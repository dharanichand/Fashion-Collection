import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function About() {
  const { store, portfolioDemo } = useStore();
  if (portfolioDemo) return <main className="section" style={{paddingTop:'9rem', minHeight:'85vh'}}><div className="container" style={{maxWidth:950}}>
    <span className="label">Engineering case study</span>
    <h1 className="display-lg" style={{margin:'1rem 0'}}>Fashion Collections Atelier</h1>
    <p className="body-lg">A full-stack MERN portfolio project maintained by Dharani Chand Ayinavolu, modelled on an Indian jewellery storefront.</p>
    <section className="card" style={{padding:'1.5rem',marginTop:'2rem'}}>
      <h2 className="display-sm">Explore the implementation</h2>
      <ul style={{margin:'1rem 0',paddingLeft:'1.25rem',lineHeight:1.9,color:'var(--text-light)'}}>
        <li>React responsive catalogue, route-level code splitting, accessible search and ecommerce state.</li>
        <li>Express REST API with input validation and role-based permissions.</li>
        <li>MongoDB indexed keyset pagination, filters, SKU search and server-calculated checkout.</li>
        <li>Try a guest shopper session, place a simulated Cash on Delivery order, view history, then cancel the sample order.</li>
      </ul>
      <p style={{color:'var(--text-muted)'}}>The public deployment uses illustrative imagery and synthetic inventory. Admin product and order management, real authentication and optional payment integrations can be exercised in a private local deployment. No shared public admin credentials are supplied.</p>
      <div style={{display:'flex',gap:'1rem',flexWrap:'wrap',marginTop:'1.5rem'}}>
        <Link className="btn btn-primary" to="/shop">Try the catalogue</Link>
        <a className="btn btn-outline" href="https://github.com/dharanichand/Fashion-Collection" target="_blank" rel="noreferrer">Source and verification notes</a>
      </div>
    </section>
  </div></main>;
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
