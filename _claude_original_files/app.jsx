import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Shield, Truck, RefreshCw, Award, ChevronRight } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';
import logoImg from '../assets/logo.jpeg';

const HERO_IMG = 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=1400&q=90';

const categories = [
  { name: 'Necklaces', count: '40+ styles', img: 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?w=600', link: '/shop?category=necklace' },
  { name: 'Silk Sarees', count: '60+ collections', img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600', link: '/shop?category=silk-saree' },
  { name: 'Earrings', count: '80+ designs', img: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?w=600', link: '/shop?category=earrings' },
  { name: 'Bangles', count: '50+ sets', img: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=600', link: '/shop?category=bangles' },
];

const trustItems = [
  { icon: Shield, title: 'Authentic Products', sub: '100% genuine & certified' },
  { icon: Truck, title: 'Free Shipping', sub: 'On orders above ₹999' },
  { icon: RefreshCw, title: 'Easy Returns', sub: '15-day hassle-free returns' },
  { icon: Award, title: 'Premium Quality', sub: 'Handcrafted by artisans' },
];

const announcements = ['✦ Free shipping on orders above ₹999', '✦ New bridal collection arrived', '✦ Flat 20% off on Kanjivaram Sarees', '✦ Authentic handcrafted jewelry', '✦ Free shipping on orders above ₹999', '✦ New bridal collection arrived', '✦ Flat 20% off on Kanjivaram Sarees', '✦ Authentic handcrafted jewelry'];

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [bestsellers, setBestsellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const [f, n, b] = await Promise.all([
          productsAPI.getAll({ featured: true, limit: 4 }),
          productsAPI.getAll({ newArrival: true, limit: 4 }),
          productsAPI.getAll({ bestseller: true, limit: 4 })
        ]);
        setFeatured(f.data.products || []);
        setNewArrivals(n.data.products || []);
        setBestsellers(b.data.products || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div>
      {/* Announcement Bar */}
      <div style={{ background: 'var(--gold)', color: 'var(--black)', padding: '0.6rem 0', overflow: 'hidden', position: 'relative', zIndex: 49, marginTop: '0' }}>
        <div className="marquee-track">
          {announcements.concat(announcements).map((a, i) => (
            <span key={i} style={{ fontFamily: 'var(--font-body)', fontSize: '0.75rem', letterSpacing: '0.08em', fontWeight: 500 }}>{a}</span>
          ))}
        </div>
      </div>

      {/* Hero */}
      <section className="hero" style={{ marginTop: '-1px' }}>
        <div className="hero-bg">
          <img src={HERO_IMG} alt="Fashion Collections" />
        </div>
        <div className="container hero-content" style={{ paddingTop: '8rem' }}>
          <div style={{ maxWidth: '680px' }}>
            <div className="label animate-fade-up" style={{ marginBottom: '1.5rem' }}>New Collection 2024</div>
            <h1 className="display-xl animate-fade-up delay-1" style={{ color: 'var(--off-white)', marginBottom: '1.5rem' }}>
              Where Every Jewel<br />
              <span style={{ color: 'var(--gold)', fontStyle: 'italic' }}>Tells a Story</span>
            </h1>
            <p className="body-lg animate-fade-up delay-2" style={{ color: 'var(--text-light)', marginBottom: '3rem', maxWidth: '480px' }}>
              Handcrafted jewelry and authentic sarees celebrating India's timeless artistry. Each piece carries the whisper of tradition.
            </p>
            <div className="animate-fade-up delay-3" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Link to="/shop" className="btn btn-primary" style={{ gap: '0.6rem' }}>
                Explore Collection <ArrowRight size={16} />
              </Link>
              <Link to="/shop?category=bridal-saree" className="btn btn-outline">
                Bridal Collection
              </Link>
            </div>
            <div className="animate-fade-up delay-4" style={{ display: 'flex', gap: '3rem', marginTop: '4rem' }}>
              {[['5000+', 'Happy Customers'], ['200+', 'Unique Designs'], ['14', 'Years of Craft']].map(([num, label]) => (
                <div key={label}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', color: 'var(--gold)', lineHeight: 1 }}>{num}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem', letterSpacing: '0.05em' }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ position: 'absolute', bottom: '2rem', left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', animation: 'fadeIn 2s ease 1s both' }}>
          <div style={{ width: '1px', height: '50px', background: 'linear-gradient(to bottom, transparent, var(--gold))' }} />
          <span style={{ fontSize: '0.65rem', letterSpacing: '0.15em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Scroll</span>
        </div>
      </section>

      {/* Trust Bar */}
      <div className="trust-bar">
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2rem' }}>
            {trustItems.map(({ icon: Icon, title, sub }) => (
              <div key={title} className="trust-item">
                <Icon size={20} className="trust-icon" color="var(--gold)" />
                <div className="trust-text">
                  <div className="title">{title}</div>
                  <div className="sub">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Categories */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <span className="label">Browse By Category</span>
            <h2 className="display-md">Our Collections</h2>
            <p>From heirloom jewelry to contemporary sarees, discover pieces crafted for every occasion.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem' }}>
            {categories.map(cat => (
              <div key={cat.name} className="category-card" onClick={() => navigate(cat.link)}>
                <img src={cat.img} alt={cat.name} loading="lazy" />
                <div className="category-card-label">
                  <span className="name">{cat.name}</span>
                  <span className="count">{cat.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="section-header" style={{ marginBottom: '3rem' }}>
              <span className="label">Editor's Picks</span>
              <h2 className="display-md">Featured Pieces</h2>
            </div>
            {loading ? (
              <div className="loading-screen"><div className="spinner" /></div>
            ) : (
              <div className="grid-4">{featured.map(p => <ProductCard key={p._id} product={p} />)}</div>
            )}
            <div style={{ textAlign: 'center', marginTop: '3rem' }}>
              <Link to="/shop?featured=true" className="btn btn-outline" style={{ gap: '0.5rem' }}>
                View All Featured <ChevronRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Banner */}
      <section style={{ position: 'relative', padding: '100px 0', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0 }}>
          <img src="https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=1400" alt="Saree Collection" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(10,10,10,0.95) 45%, rgba(10,10,10,0.3))' }} />
        </div>
        <div className="container" style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ maxWidth: '500px' }}>
            <span className="label" style={{ display: 'block', marginBottom: '1rem' }}>Exclusive Offer</span>
            <h2 className="display-lg" style={{ color: 'var(--off-white)', marginBottom: '1rem' }}>
              Bridal Saree<br /><span style={{ color: 'var(--gold)', fontStyle: 'italic' }}>Collection 2024</span>
            </h2>
            <p style={{ color: 'var(--text-light)', marginBottom: '2.5rem', fontSize: '1rem', lineHeight: 1.7 }}>
              Drape yourself in heritage. Our bridal collection features handpicked Kanjivaram, Banarasi, and designer sarees for your most special day.
            </p>
            <Link to="/shop?category=bridal-saree" className="btn btn-primary">
              Shop Bridal Collection
            </Link>
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-header" style={{ marginBottom: '3rem' }}>
              <span className="label">Just In</span>
              <h2 className="display-md">New Arrivals</h2>
            </div>
            <div className="grid-4">{newArrivals.map(p => <ProductCard key={p._id} product={p} />)}</div>
            <div style={{ textAlign: 'center', marginTop: '3rem' }}>
              <Link to="/shop?newArrival=true" className="btn btn-outline">See All New Arrivals</Link>
            </div>
          </div>
        </section>
      )}

      {/* Bestsellers */}
      {bestsellers.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="section-header" style={{ marginBottom: '3rem' }}>
              <span className="label">Customer Favorites</span>
              <h2 className="display-md">Bestsellers</h2>
            </div>
            <div className="grid-4">{bestsellers.map(p => <ProductCard key={p._id} product={p} />)}</div>
            <div style={{ textAlign: 'center', marginTop: '3rem' }}>
              <Link to="/shop?bestseller=true" className="btn btn-outline">Shop All Bestsellers</Link>
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      <section className="section" style={{ background: 'var(--black-2)', paddingTop: '80px', paddingBottom: '80px' }}>
        <div className="container">
          <div className="section-header" style={{ marginBottom: '4rem' }}>
            <span className="label">What They Say</span>
            <h2 className="display-md">Loved by Customers</h2>
          </div>
          <div className="grid-3">
            {[
              { name: 'Priya Sharma', city: 'Hyderabad', rating: 5, text: 'The Kundan necklace I ordered was absolutely stunning! The quality exceeded my expectations. Will definitely order again.' },
              { name: 'Meera Reddy', city: 'Chennai', rating: 5, text: 'My Kanjivaram saree arrived in perfect condition. The zari work is breathtaking. Got so many compliments at the wedding!' },
              { name: 'Ananya Iyer', city: 'Bangalore', rating: 5, text: 'Excellent service and beautiful products. The packaging was so elegant it felt like unwrapping a gift. Love this store!' },
            ].map((t, i) => (
              <div key={i} className="card" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', marginBottom: '1rem', gap: '2px' }}>
                  {[...Array(t.rating)].map((_, j) => (
                    <span key={j} style={{ color: 'var(--gold)', fontSize: '0.9rem' }}>★</span>
                  ))}
                </div>
                <p style={{ color: 'var(--text-light)', fontSize: '0.95rem', lineHeight: 1.7, marginBottom: '1.5rem', fontStyle: 'italic' }}>
                  "{t.text}"
                </p>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', color: 'var(--gold)' }}>{t.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.city}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="section-sm" style={{ background: 'var(--black-3)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <span className="label" style={{ display: 'block', marginBottom: '1rem' }}>Stay Connected</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', marginBottom: '0.5rem' }}>Join Our Inner Circle</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '2rem', fontSize: '0.9rem' }}>Get early access to new arrivals, exclusive offers, and styling tips.</p>
          <form onSubmit={e => e.preventDefault()} style={{ display: 'flex', gap: '0.75rem', maxWidth: '460px', margin: '0 auto' }}>
            <input className="input" type="email" placeholder="Your email address" style={{ flex: 1 }} />
            <button className="btn btn-primary" type="submit">Subscribe</button>
          </form>
        </div>
      </section>
    </div>
  );
}