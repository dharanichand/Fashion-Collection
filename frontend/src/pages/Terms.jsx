import React from 'react';

export default function Terms() {
  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      <section className="section">
        <div className="container" style={{ maxWidth: '900px' }}>
          <span className="label">Policies</span>
          <h1 className="display-md" style={{ margin: '1rem 0 1.5rem' }}>Terms & Conditions</h1>
          <div style={{ color: 'var(--text-light)', lineHeight: 1.8, display: 'grid', gap: '1rem' }}>
            <p>By using Fashion Collections, customers agree to provide accurate account, delivery and payment information.</p>
            <p>Product images, prices and availability may be updated as inventory changes. Orders are confirmed only after successful payment verification.</p>
            <p>Returns, exchanges and cancellations are handled according to the store policy shared at checkout or by customer support.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
