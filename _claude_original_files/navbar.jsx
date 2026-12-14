import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, Heart, User, Search, Menu, X, LogOut, Package } from 'lucide-react';
import { useApp } from '../context/AppContext';
import logoImg from '../assets/logo.jpeg';

const Navbar = () => {
  const { user, logout, cartCount, setCartOpen } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Shop' },
    { to: '/shop?category=jewelry', label: 'Jewelry' },
    { to: '/shop?category=saree', label: 'Sarees' },
    { to: '/about', label: 'About' },
  ];

  return (
    <>
      <nav className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="nav-inner">
          <Link to="/" className="nav-logo">
            <img src={logoImg} alt="Fashion Collections" />
            <div className="nav-logo-text">
              <span className="name">Fashion Collections</span>
              <span className="tagline">Jewelry & More</span>
            </div>
          </Link>

          <div className="nav-links">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`nav-link ${location.pathname === link.to ? 'active' : ''}`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="nav-actions">
            <button className="nav-icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search size={18} />
            </button>

            {user ? (
              <div style={{ position: 'relative' }}>
                <button className="nav-icon-btn" onClick={() => setUserMenuOpen(!userMenuOpen)} aria-label="Account">
                  <User size={18} />
                </button>
                {userMenuOpen && (
                  <div style={{
                    position: 'absolute', right: 0, top: 'calc(100% + 0.5rem)',
                    background: 'var(--black-3)', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)', padding: '0.5rem',
                    minWidth: '180px', zIndex: 100
                  }}>
                    <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', marginBottom: '0.25rem' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--gold)', fontWeight: 500 }}>{user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
                    </div>
                    <Link to="/profile" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', color: 'var(--text-light)', fontSize: '0.85rem', borderRadius: 'var(--radius)', transition: 'all 0.2s' }}
                      onMouseOver={e => e.currentTarget.style.background = 'rgba(240,192,96,0.06)'}
                      onMouseOut={e => e.currentTarget.style.background = 'none'}
                    >
                      <User size={14} /> My Profile
                    </Link>
                    <Link to="/orders" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', color: 'var(--text-light)', fontSize: '0.85rem', borderRadius: 'var(--radius)', transition: 'all 0.2s' }}
                      onMouseOver={e => e.currentTarget.style.background = 'rgba(240,192,96,0.06)'}
                      onMouseOut={e => e.currentTarget.style.background = 'none'}
                    >
                      <Package size={14} /> My Orders
                    </Link>
                    <button onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', color: '#E74C3C', fontSize: '0.85rem', width: '100%', borderRadius: 'var(--radius)', transition: 'all 0.2s', background: 'none', border: 'none', cursor: 'pointer' }}
                      onMouseOver={e => e.currentTarget.style.background = 'rgba(231,76,60,0.08)'}
                      onMouseOut={e => e.currentTarget.style.background = 'none'}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/auth" className="nav-icon-btn" aria-label="Login">
                <User size={18} />
              </Link>
            )}

            <button className="nav-icon-btn" onClick={() => setCartOpen(true)} aria-label="Cart" style={{ position: 'relative' }}>
              <ShoppingBag size={18} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>

            <button className="nav-icon-btn mobile-menu-btn" onClick={() => setMobileOpen(!mobileOpen)} style={{ display: 'flex' }}>
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div style={{
            background: 'var(--black-2)', borderTop: '1px solid var(--border)',
            padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem'
          }}>
            {navLinks.map(link => (
              <Link key={link.to} to={link.to} className="nav-link" style={{ fontSize: '1rem', padding: '0.5rem 0' }}>
                {link.label}
              </Link>
            ))}
            {!user && (
              <Link to="/auth" className="btn btn-primary" style={{ textAlign: 'center' }}>Sign In</Link>
            )}
          </div>
        )}
      </nav>

      {/* Search Overlay */}
      {searchOpen && (
        <div className="overlay" onClick={() => setSearchOpen(false)}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '600px' }}>
            <div className="label" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Search Our Collection</div>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                className="input"
                placeholder="Necklace, Silk Saree, Bangles..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                autoFocus
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-primary">
                <Search size={16} />
              </button>
            </form>
            <button style={{ display: 'block', margin: '1.5rem auto 0', color: 'var(--text-muted)', fontSize: '0.8rem', background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => setSearchOpen(false)}>
              Press ESC or click outside to close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;