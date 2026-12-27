// Local-only test/demo. Creates a fresh disposable MongoDB instance; never reads .env
// or an existing database URI. Use the production frontend build for browser checks.
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { MongoMemoryReplSet } = require('../backend/node_modules/mongodb-memory-server');
const mongoose = require('../backend/node_modules/mongoose');

const extra = Number(process.env.PORTFOLIO_DEMO_ROWS || 72);
const port = Number(process.env.PORTFOLIO_DEMO_PORT || 5180);
if (!Number.isInteger(extra) || extra < 0 || extra > 250000 ||
    !Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Invalid local demo port or row count.');
}
if (!fs.existsSync(path.join(__dirname, '../frontend/dist/index.html'))) {
  throw new Error('Run npm run build --prefix frontend first.');
}

const showcase = [
  ['Kundan Heirloom Necklace Set','jewellery-sets',1899,'The centrepiece of the collection, with gold-toned Kundan ornament and matching earrings.'],
  ['Temple Jhumka Earrings','earrings',649,'Sculptural temple earrings with rich red and green accents.'],
  ['Sunlit Gold Bangles','bangles',799,'Four engraved gold-toned bangles designed for stacking.'],
  ['Bridal Garnet Necklace','bridal-sets',1499,'A richly worked occasion necklace with deep red accents.'],
  ['Solstice Stone Ring','rings',349,'An adjustable gold-toned ring with a bright single stone.'],
  ['Noor Mangalsutra Chain','mangalsutra',1199,'Delicate black beads and a warm gold-toned pendant.'],
  ['Moonlit Anklet Pair','anklets',499,'A pair of gold-toned anklets with tiny movement and detail.'],
  ['Polki Pearl Tikka','maang-tikka',449,'A dress-occasion headpiece with a single pearl drop.'],
];
const asEntry = (item, i) => {
  const [name, category, price, description] = item;
  const categoryImage = {'jewellery-sets':'necklace',earrings:'earrings',bangles:'bangles',rings:'ring',mangalsutra:'mangalsutra',anklets:'anklets','maang-tikka':'tikka'}[category];
  const imageFile = category === 'bridal-sets' ? 'campaign-bridal.webp' : category === 'jewellery-sets' ? 'atelier-jewellery.webp' : 'catalogue-' + categoryImage + '.webp';
  const fallback = fs.existsSync(path.join(__dirname, '../frontend/dist/atelier-jewellery.webp')) ?
    '/atelier-jewellery.webp' : '/atelier-art.svg';
  const url = fs.existsSync(path.join(__dirname, '../frontend/dist', imageFile)) ? '/' + imageFile : fallback;
  return { name, category, price, description, sku: 'DEMO-' + i, isActive: true, stock: i % 17 === 15 ? 0 : 8,
    material: 'Rolled Gold', featured: i < 4, newArrival: i % 3 === 0, bestseller: i % 7 === 0,
    originalPrice: price + 200, tags: [category], images: [{ url, alt: name }],
    ratings: {average: i < 8 ? 4.6 : (i % 26) / 5, count: i < 8 ? 8 + i : 0},
    createdAt: new Date(1765000000000 + (i < 8 ? 50000000 + (8 - i) * 1000 : Math.floor(i / 4) * 1000)),
    updatedAt: new Date(1765000000000)
  };
};

let server, mongo;
async function stop() {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}
async function main() {
  mongo = await MongoMemoryReplSet.create({replSet:{count:1,ip:'127.0.0.1',dbName:'fashion_portfolio_only',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
  process.env.MONGODB_URI = mongo.getUri('fashion_portfolio_only');
  process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
  for (const key of Object.keys(process.env)) {
    if (/^(RAZORPAY_|CLOUDINARY_|GOOGLE_CLIENT_ID|STORE_(PHONE|WHATSAPP|EMAIL|ADDRESS|INSTAGRAM|FACEBOOK)$)/.test(key)) delete process.env[key];
  }
  // dotenv loads from cwd. Sandbox the demo outside any project .env.
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'fashion-portfolio-')));
  process.env.NODE_ENV = 'production';
  // This loopback-only benchmark intentionally tests private-store APIs.
  process.env.PORTFOLIO_DEMO = 'false';
  delete process.env.PORTFOLIO_DB_NAME;
  process.env.COD_ENABLED = 'true';
  process.env.COD_MAX_AMOUNT = '10000';
  process.env.CLIENT_URL = 'http://127.0.0.1:' + port;
  mongoose.set('autoIndex', false);
  const Product = require('../backend/models/Product');
  const User = require('../backend/models/User');
  const Order = require('../backend/models/Order');
  const app = require('../backend/server');
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([Product.createCollection(), User.createCollection(), Order.createCollection()]);
  const rows = showcase.map(asEntry);
  await Product.collection.insertMany(rows);
  for (let first = 0; first < extra; first += 2000) {
    const records = Array.from({length:Math.min(2000, extra-first)}, (_,index) => {
      const n = first + index;
      const item = showcase[n % showcase.length];
      const e = asEntry(item, n+8);
      e.name = item[0] + ' · Edition ' + String(n+1).padStart(5,'0');
      e.price += n % 31;
      return e;
    });
    await Product.collection.insertMany(records, {ordered:false});
  }
  await Promise.all([Product.createIndexes(), User.createIndexes(), Order.createIndexes()]);
  await User.create({name:'Demo Owner',email:'owner@example.test',password:'DemoOwnerOnly42!',role:'admin'});
  server = app.listen(port,'127.0.0.1');
  await once(server,'listening');
  process.on('SIGTERM',() => stop().then(() => process.exit(0)));
  process.on('SIGINT',() => stop().then(() => process.exit(0)));
  console.log(JSON.stringify({event:'portfolio-demo-ready',url:'http://127.0.0.1:'+port,rows:rows.length+extra}));
  if (process.env.PORTFOLIO_BENCHMARK === '1') {
    const {benchmark} = require('./portfolio-benchmark.cjs');
    console.log(JSON.stringify(await benchmark(Product, rows.length + extra, 'http://127.0.0.1:' + port)));
    await stop();
  }
}
main().catch(async e => {console.error(e); await stop(); process.exitCode=1;});
