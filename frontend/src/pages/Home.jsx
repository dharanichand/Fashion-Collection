import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, RefreshCw, Sparkles, Gem, Heart, Crown, Gift, ChevronRight } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';
import { useStore } from '../context/StoreContext';

const HERO_IMG = 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?auto=format&fit=crop&w=1200&q=82';

const moodCards = [
  { name: 'Wedding & Bridal', sub: 'Complete sets for the big day', icon: Crown, link: '/shop?category=bridal-sets' },
  { name: 'Festive Wear', sub: 'Statement pieces for pujas and celebrations', icon: Sparkles, link: '/shop?category=jewellery-sets' },
  { name: 'Everyday Elegance', sub: 'Light earrings, chains and bangles', icon: Gem, link: '/shop?category=earrings' },
  { name: 'Gifting Picks', sub: 'Beautiful pieces that feel personal', icon: Gift, link: '/shop?bestseller=true' },
];

const categories = [
  { name: 'Jewellery Sets', count: 'Necklace and earring sets', img: 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?auto=format&fit=crop&w=720&q=78', link: '/shop?category=jewellery-sets' },
  { name: 'Bangles', count: 'Kadas and bangle sets', img: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=720&q=78', link: '/shop?category=bangles' },
  { name: 'Earrings', count: 'Jhumkas, studs and drops', img: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?auto=format&fit=crop&w=720&q=78', link: '/shop?category=earrings' },
];

const makeTrustItems = (shipping) => [
  { icon: ShieldCheck, title: 'Rolled Gold Quality', sub: 'Long-lasting shine, quality checked' },
  { icon: Truck, title: 'Delivery Across India', sub: `Free delivery above ₹${shipping.freeAbove}` },
  { icon: RefreshCw, title: 'Easy Support', sub: 'Quick help on WhatsApp' },
  { icon: Heart, title: 'Cash on Delivery', sub: 'Pay online or when it arrives' },
];

const ProductSection = ({ label, title, products, link }) => {
  if (!products.length) return null;

  return (
    <section className="section product-strip fc-product-showcase">
      <div className="container">
        <div className="section-header fc-section-header">
          <span className="label">{label}</span>
          <h2 className="display-md">{title}</h2>
        </div>
        <div className="grid-4 fc-product-grid">
          {products.map(product => <ProductCard key={product._id} product={product} />)}
        </div>
        <div className="fc-center-action">
          <Link to={link} className="btn btn-outline">
            View Collection <ChevronRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { store, shipping } = useStore();
  const trustItems = makeTrustItems(shipping);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await productsAPI.getAll({ limit: 12, sort: 'newest' });
      setProducts(res.data.products || []);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadProducts(); }, []);

  const featured = useMemo(() => {
    const list = products.filter(product => product.featured);
    return (list.length ? list : products).slice(0, 4);
  }, [products]);

  const newArrivals = useMemo(() => products.filter(product => product.newArrival).slice(0, 4), [products]);
  const bestsellers = useMemo(() => products.filter(product => product.bestseller).slice(0, 4), [products]);

  return (
    <div className="fc-home">
      <section className="fc-hero">
        <div className="container fc-hero-grid">
          <div className="fc-hero-copy">
            <span className="fc-eyebrow"><Sparkles size={15} /> New rolled gold designs for festive and bridal looks</span>
            <h1 className="fc-hero-title">
              Rolled gold jewellery that shines like the real thing.
            </h1>
            <p className="fc-hero-text">Beautiful necklace sets, bangles and earrings for weddings, festivals and everyday wear — made to last, priced fairly, delivered across India.</p>
            <div className="fc-hero-actions">
              <Link to="/shop" className="btn btn-primary">Start Shopping <ArrowRight size={16} /></Link>
              <Link to="/shop?category=bridal-sets" className="btn btn-outline">Bridal Sets</Link>
            </div>
            <div className="fc-hero-points" aria-label="Store highlights">
              <span>Rolled gold</span>
              <span>Cash on delivery</span>
              <span>Secure checkout</span>
            </div>
          </div>

          <div className="fc-hero-photo-wrap" aria-hidden="true">
            <div className="fc-hero-photo-card">
              <img src={HERO_IMG} alt={`${store.name} rolled gold jewellery`} />
              <div className="fc-hero-photo-note">
                <span>{store.name}</span>
                <strong>Festive • Bridal • Everyday Grace</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="fc-trust-strip">
        <div className="container fc-trust-grid">
          {trustItems.map(({ icon: Icon, title, sub }) => (
            <div key={title} className="fc-trust-card">
              <Icon size={20} />
              <div>
                <strong>{title}</strong>
                <span>{sub}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section fc-mood-section">
        <div className="container">
          <div className="section-header fc-section-header">
            <span className="label">Shop By Occasion</span>
            <h2 className="display-md">Find what you need faster</h2>
            <p>Pick by occasion, gift or style.</p>
          </div>
          <div className="mood-grid fc-mood-grid">
            {moodCards.map(({ icon: Icon, name, sub, link }) => (
              <button key={name} className="mood-card fc-mood-card" onClick={() => navigate(link)}>
                <span className="mood-icon"><Icon size={20} /></span>
                <span className="mood-name">{name}</span>
                <span className="mood-sub">{sub}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section fc-collections-section">
        <div className="container">
          <div className="section-header fc-section-header">
            <span className="label">Main Collections</span>
            <h2 className="display-md">Shop our collections</h2>
          </div>
          <div className="category-grid editorial-category-grid fc-category-grid">
            {categories.map(category => (
              <button key={category.name} className="category-card fc-category-card" onClick={() => navigate(category.link)}>
                <img src={category.img} alt={category.name} loading="lazy" />
                <div className="category-card-label">
                  <span className="name">{category.name}</span>
                  <span className="count">{category.count}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="loading-screen"><div className="spinner" /></div>
        </section>
      ) : products.length === 0 ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="empty-products-panel">
              <span className="label">New designs coming soon</span>
              <h2 className="display-sm">Our collection is being updated</h2>
              <p>Please check back shortly, or message us to see the latest designs.</p>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link to="/contact" className="btn btn-primary">Contact us</Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <ProductSection label="Latest Arrivals" title="Fresh pieces you can shop today" products={featured} link="/shop?featured=true" />

          <section className="fc-story-banner">
            <div className="container fc-story-grid">
              <div>
                <span className="label">Why {store.name}</span>
                <h2 className="display-md">Real quality, honest prices.</h2>
              </div>
              <p>
                Every design is checked before it is packed. Rolled gold keeps its colour far longer than ordinary imitation jewellery, and our team is a WhatsApp message away.
              </p>
              <Link to="/about" className="btn btn-outline">Our Story</Link>
            </div>
          </section>

          <ProductSection label="New Arrivals" title="Recently added favourites" products={newArrivals.length ? newArrivals : products.slice(4, 8)} link="/shop?newArrival=true" />
          <ProductSection label="Most Loved" title="Popular with customers" products={bestsellers.length ? bestsellers : products.slice(8, 12)} link="/shop?bestseller=true" />
        </>
      )}
    </div>
  );
}
