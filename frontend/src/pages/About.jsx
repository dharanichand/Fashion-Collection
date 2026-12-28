import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function About() {
  const { store, portfolioDemo } = useStore();
  if (portfolioDemo) return (
    <main className="section" style={{ paddingTop: '9rem', minHeight: '85vh' }}>
      <div className="container" style={{ maxWidth: '950px' }}>
        <span className="label">Our Story</span>
        <h1 className="display-lg" style={{ margin: '1rem 0' }}>Fashion Collections Atelier</h1>
        <p className="body-lg" style={{ color: 'var(--text-light)', marginBottom: '1.5rem' }}>
          Jewellery for the moments you want to remember. Our catalogue brings together rolled gold designs inspired by Indian craftsmanship, from statement bridal sets to delicate everyday pieces.
        </p>
        <section className="card" style={{ padding: '1.5rem', marginTop: '2rem' }}>
          <h2 className="display-sm">Discover your style</h2>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            Explore classic necklaces, intricate jhumkas, elegant bangles and more. Browse by occasion, design and price to find inspiration for weddings, celebrations and everyday styling.
          </p>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            This catalogue contains illustrative product images and sample inventory. Orders are simulated; no payments or shipments occur.
          </p>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
            <Link className="btn btn-primary" to="/shop">Explore Collection</Link>
            <Link className="btn btn-outline" to="/contact">Contact Us</Link>
          </div>
        </section>
      </div>
    </main>
  );
  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      <section className="section">
        <div className="container" style={{ maxWidth: '950px' }}>
          <span className="label">Our Story</span>
          <h1 className="display-lg" style={{ margin: '1rem 0' }}>{store.name}</h1>
          <p className="body-lg" style={{ color: 'var(--text-light)', marginBottom: '1.5rem' }}>
            We are a family-run jewellery business bringing you beautiful rolled gold designs for weddings, festivals and everyday wear — at prices that feel fair.
          </p>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            Every piece is hand-picked and quality checked before it is packed. Rolled gold keeps its rich golden shine far longer than ordinary imitation jewellery, and we are always one message away if you need help choosing a design, a size or a gift.
          </p>
          <Link to="/shop" className="btn btn-primary" style={{ marginTop: '2rem' }}>Explore Collection</Link>
        </div>
      </section>
    </div>
  );
}
