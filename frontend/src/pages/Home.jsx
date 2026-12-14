import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, RefreshCw, Sparkles, Gem, Heart, Crown, Gift, ChevronRight } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';

const HERO_IMG = 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=82';

const moodCards = [
  { name: 'Wedding Guest', sub: 'Elegant sarees and jewelry sets for celebrations', icon: Crown, link: '/shop?category=bridal-saree' },
  { name: 'Festive Wear', sub: 'Silks, bangles and statement pieces for pujas', icon: Sparkles, link: '/shop?category=silk-saree' },
  { name: 'Jewelry Sets', sub: 'Necklaces, chokers, earrings and harams', icon: Gem, link: '/shop?category=necklace' },
  { name: 'Gifting Picks', sub: 'Beautiful pieces that feel personal and special', icon: Gift, link: '/shop?bestseller=true' },
];

const categories = [
  { name: 'Sarees', count: 'Silk, cotton and designer drapes', img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=720&q=78', link: '/shop?category=saree' },
  { name: 'Jewelry', count: 'Necklaces, bangles and earrings', img: 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?auto=format&fit=crop&w=720&q=78', link: '/shop?category=jewelry' },
  { name: 'Bridal Edit', count: 'Complete wedding-ready looks', img: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=720&q=78', link: '/shop?category=bridal-saree' },
];

const trustItems = [
  { icon: ShieldCheck, title: 'Quality Checked', sub: 'Every product is curated before listing' },
  { icon: Truck, title: 'Fast Shipping', sub: 'Free delivery above ₹999' },
  { icon: RefreshCw, title: 'Easy Support', sub: 'Simple help for returns and sizing' },
  { icon: Heart, title: 'Wishlist Friendly', sub: 'Save favourites and compare later' },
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

  const loadProducts = async ({ forceSeed = false } = {}) => {
    setLoading(true);
    try {
      if (forceSeed) await productsAPI.seed();
      let res = await productsAPI.getAll({ limit: 12, sort: 'newest' });
      let list = res.data.products || [];

      if (list.length === 0) {
        await productsAPI.seed();
        res = await productsAPI.getAll({ limit: 12, sort: 'newest' });
        list = res.data.products || [];
      }

      setProducts(list);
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
            <span className="fc-eyebrow"><Sparkles size={15} /> New arrivals for festive and bridal looks</span>
            <h1 className="fc-hero-title">
              Beautiful sarees and jewelry, chosen for real women.
            </h1>
            <p className="fc-hero-text">
              Shop clear collections, save favourites, add to cart quickly and checkout without confusion. Fashion Collections brings sarees, jewelry and gifting pieces into one friendly boutique experience.
            </p>
            <div className="fc-hero-actions">
              <Link to="/shop" className="btn btn-primary">Start Shopping <ArrowRight size={16} /></Link>
              <Link to="/wishlist" className="btn btn-outline">View Wishlist</Link>
            </div>
            <div className="fc-hero-points" aria-label="Store highlights">
              <span>Easy browsing</span>
              <span>Wishlist saved</span>
              <span>Secure checkout</span>
            </div>
          </div>

          <div className="fc-hero-photo-wrap" aria-hidden="true">
            <div className="fc-hero-photo-card">
              <img src={HERO_IMG} alt="Elegant Fashion Collections bridal saree and jewelry inspiration" />
              <div className="fc-hero-photo-note">
                <span>Fashion Collections</span>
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
            <p>Simple choices designed for women shopping by event, outfit, gifting need or personal style.</p>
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
            <h2 className="display-md">Shop without getting lost</h2>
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
              <span className="label">No products in database</span>
              <h2 className="display-sm">Seed demo products to test cart and payment</h2>
              <p>The database is empty or your backend did not seed products yet. Click below to load demo saree and jewelry products.</p>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => loadProducts({ forceSeed: true })}>Load Demo Products</button>
                <Link to="/shop" className="btn btn-outline">Open Shop</Link>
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
                <span className="label">Why Fashion Collections</span>
                <h2 className="display-md">A boutique feel, but easier to use.</h2>
              </div>
              <p>
                Clear categories, readable product cards, wishlist saving and a smooth checkout flow help customers choose confidently without feeling overwhelmed.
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
