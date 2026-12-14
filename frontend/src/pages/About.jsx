import React from 'react';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      <section className="section">
        <div className="container" style={{ maxWidth: '950px' }}>
          <span className="label">Our Story</span>
          <h1 className="display-lg" style={{ margin: '1rem 0' }}>Fashion Collections</h1>
          <p className="body-lg" style={{ color: 'var(--text-light)', marginBottom: '1.5rem' }}>
            Fashion Collections is a boutique-inspired saree and jewelry store built for festive, bridal and everyday elegance. The goal is simple: make traditional fashion feel premium, easy to browse and trustworthy online.
          </p>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            Every product section is designed around clarity: curated collections, smooth product browsing, wishlist saving, cart flow and secure checkout integration for a complete shopping experience.
          </p>
          <Link to="/shop" className="btn btn-primary" style={{ marginTop: '2rem' }}>Explore Collection</Link>
        </div>
      </section>
    </div>
  );
}
