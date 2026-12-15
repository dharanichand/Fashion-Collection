import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function About() {
  const { store } = useStore();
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
