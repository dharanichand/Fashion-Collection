import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Gem, PackageCheck, Truck, Sparkles } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';
import { useStore, inr } from '../context/StoreContext';

const collections = [
  { name: 'Bridal & Ceremony', description: 'Ornate sets for the rituals that matter.', number: '01', tone: 'jade', link: '/shop?category=bridal-sets', img: '/campaign-bridal.webp' },
  { name: 'Bangles & Kadas', description: 'Pieces to layer, stack and make your own.', number: '02', tone: 'wine', link: '/shop?category=bangles', img: '/campaign-bangles.webp' },
  { name: 'Earrings', description: 'A small detail with a point of view.', number: '03', tone: 'sand', link: '/shop?category=earrings', img: '/catalogue-earrings.webp' },
];

export default function Home() {
  const { store, shipping, cod, portfolioDemo, loaded, configError } = useStore();
  const publicPresentation = portfolioDemo || !loaded || !!configError;
  const [result, setResult] = useState({ status: 'loading', products: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    productsAPI.getAll({ pagination: 'cursor', limit: 4, sort: 'newest' }, { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setResult({ status: 'ready', products: data.products || [] }); })
      .catch(() => { if (!request.signal.aborted) setResult({ status: 'error', products: [] }); });
    return () => request.abort();
  }, [attempt]);

  const benefits = [
    { icon: Gem, title: 'Rolled gold', subtitle: 'Made for dressing up or down' },
    { icon: publicPresentation ? Sparkles : Truck, title: publicPresentation ? 'Curated collections' : 'Delivery to eligible pincodes', subtitle: publicPresentation ? 'Find pieces by occasion and style' : shipping.freeAbove > 0 ? `Free delivery over ${inr(shipping.freeAbove)}` : 'See delivery options at checkout' },
    { icon: PackageCheck, title: publicPresentation ? 'Shopper account' : cod.enabled ? 'Cash on delivery' : 'Order tracking', subtitle: publicPresentation ? 'Save favourites and view your orders' : cod.enabled ? 'Available on eligible orders' : 'See updates in your account' },
  ];

  return (
    <main className="atelier atelier-home" id="main-content" tabIndex={-1}>
      <section className="atelier-hero" aria-labelledby="atelier-title">
        <div className="atelier-container atelier-hero-inner">
          <div className="atelier-hero-copy">
            <span className="atelier-kicker">Fashion Collections · The Jewellery Edit</span>
            <h1 id="atelier-title">Jewellery for your <em>best</em> days.</h1>
            <p>Thoughtfully chosen pieces for wedding mornings, festivals and all the celebrations in between.</p>
            <div className="atelier-hero-actions">
              <Link className="atelier-button primary" to="/shop">Explore the collection <ArrowRight size={18} aria-hidden="true" /></Link>
              <Link className="atelier-button subtle" to="/shop?category=bridal-sets">Shop bridal <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </div>
            <div className="atelier-hero-index"><span>01</span><span aria-hidden="true" /><span>The Occasion Edit</span></div>
          </div>
          <figure className="atelier-hero-art">
            <img src="/campaign-bridal.webp" srcSet="/campaign-bridal-mobile.webp 750w, /campaign-bridal.webp 1400w" sizes="(max-width: 760px) 95vw, 55vw" alt="Gold Kundan bridal necklace with ruby and emerald stones on a deep green velvet bust" onError={event => { if (!event.currentTarget.src.endsWith('/atelier-art.svg')) event.currentTarget.src = '/atelier-art.svg'; }} width="1536" height="1024" fetchPriority="high" />
            <figcaption><span>New arrival</span><span>The bridal edit</span></figcaption>
          </figure>
        </div>
      </section>

      <section className="atelier-feature" aria-labelledby="feature-title">
        <div className="atelier-container atelier-feature-grid">
          <div className="atelier-feature-image"><img src="/campaign-bangles.webp" alt="Ornate gold bangles with ruby and green enamel details" width="1254" height="1254" loading="lazy" /></div>
          <div className="atelier-feature-copy">
            <span className="atelier-kicker">Made to be noticed</span>
            <h2 id="feature-title">The bangle stack, refined.</h2>
            <p>From delicate everyday pairs to statement kadas, find the finishing touch that makes an outfit feel complete.</p>
            <Link className="atelier-button primary" to="/shop?category=bangles">Shop bangles <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="atelier-benefits" aria-label="Shopping information">
        <div className="atelier-container atelier-benefit-grid">
          {benefits.map(({ icon: Icon, title, subtitle }) => (
            <div key={title}>
              <Icon size={23} strokeWidth={1.4} aria-hidden="true" />
              <div><strong>{title}</strong><span>{subtitle}</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="atelier-container atelier-section" aria-labelledby="collections-title">
        <div className="atelier-section-head">
          <div><span className="atelier-kicker">The collection · 01–03</span><h2 id="collections-title">Find your piece.</h2></div>
          <Link className="atelier-text-link" to="/shop">Browse all jewellery <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="atelier-collections">
          {collections.map(({ link, img, name, description, number, tone }) => (
            <Link className={`atelier-collection ${tone}`} key={name} to={link}>
              <div className="atelier-collection-art"><img src={img} alt="" width="660" height="540" loading="lazy" onError={e => { if (!e.currentTarget.src.endsWith('/atelier-art.svg')) e.currentTarget.src = '/atelier-art.svg'; }} /><span>{number}</span></div>
              <div className="atelier-collection-caption"><div><h3>{name}</h3><p>{description}</p></div><div className="atelier-arrow"><ArrowUpRight size={21} aria-hidden="true" /></div></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="atelier-latest" aria-labelledby="latest-title">
        <div className="atelier-container atelier-section">
          <div className="atelier-section-head">
            <div><span className="atelier-kicker">Fresh from the catalogue</span><h2 id="latest-title">The latest arrivals.</h2></div>
            <Link className="atelier-text-link" to="/shop?sort=newest">Shop newest <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
          <div aria-busy={result.status === 'loading'}>
            {result.status === 'loading' && <><p className="atelier-sr" role="status">Loading the latest jewellery.</p><div className="atelier-products" aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <div key={i} className="atelier-skeleton" />)}</div></>}
            {result.status === 'error' && <div className="atelier-state"><Gem aria-hidden="true" /><h3>We couldn’t load the latest pieces.</h3><p>The rest of the collection is still here to explore.</p><button className="atelier-button primary" onClick={() => { setResult({ status: 'loading', products: [] }); setAttempt(n => n + 1); }}>Try again</button></div>}
            {result.status === 'ready' && (result.products.length ? <div className="atelier-products">{result.products.map(product => <ProductCard key={product._id} product={product} />)}</div> : <div className="atelier-state"><Gem aria-hidden="true" /><h3>New pieces are on their way.</h3><p>Explore our collection categories in the meantime.</p></div>)}
          </div>
        </div>
      </section>

      <section className="atelier-container atelier-section atelier-story">
        <div><span className="atelier-kicker">Meet {store.name}</span><h2>Dress for the memory.</h2></div>
        <p>A wedding, a family celebration, one more reason to get dressed up. Make the jewellery you reach for part of the story.</p>
        <Link className="atelier-text-link" to="/about">About the shop <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </section>
    </main>
  );
}
