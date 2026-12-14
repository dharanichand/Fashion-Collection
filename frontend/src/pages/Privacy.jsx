import React from 'react';

export default function Privacy() {
  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      <section className="section">
        <div className="container" style={{ maxWidth: '900px' }}>
          <span className="label">Privacy</span>
          <h1 className="display-md" style={{ margin: '1rem 0 1.5rem' }}>Privacy Policy</h1>
          <div style={{ color: 'var(--text-light)', lineHeight: 1.8, display: 'grid', gap: '1rem' }}>
            <p>Fashion Collections uses customer information only for account access, order processing, delivery support and customer service.</p>
            <p>Payment details are processed through the payment gateway and are not stored directly on this website.</p>
            <p>Wishlist and cart preferences may be stored locally in the browser to improve the shopping experience.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
