import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="section" style={{ paddingTop: '9rem', minHeight: '70vh', textAlign: 'center' }}>
      <div className="container">
        <span className="label">404</span>
        <h1 className="display-md" style={{ margin: '1rem 0' }}>Page not found</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>The page you are looking for does not exist or has moved.</p>
        <Link to="/shop" className="btn btn-primary">Browse jewellery</Link>
      </div>
    </main>
  );
}
