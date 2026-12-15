import React from 'react';

export default class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <div>
          <h1 style={{ marginBottom: '0.5rem' }}>Something went wrong</h1>
          <p style={{ marginBottom: '1.5rem', opacity: 0.7 }}>Please refresh the page. If it keeps happening, contact the store.</p>
          <button onClick={() => window.location.assign('/')} style={{ padding: '0.8rem 1.6rem', cursor: 'pointer' }}>Go to home</button>
        </div>
      </div>
    );
  }
}
