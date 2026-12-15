import React from 'react';

export default function PolicyPage({ label = 'Policies', title, children }) {
  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      <section className="section">
        <div className="container" style={{ maxWidth: '900px' }}>
          <span className="label">{label}</span>
          <h1 className="display-md" style={{ margin: '1rem 0 1.5rem' }}>{title}</h1>
          <div className="policy-body">{children}</div>
        </div>
      </section>
    </div>
  );
}
