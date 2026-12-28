import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, Heart, User, Search, Menu, X, LogOut, Package } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useStore } from '../context/StoreContext';
const logoMarkImg = '/fashion-logo-mark.png';

const Navbar = () => {
  const { user, logout, cartCount, wishlistCount, setCartOpen } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchDialog = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { store, portfolioDemo } = useStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // A single palette is intentional: it keeps shopping, checkout and account pages visually consistent.
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.setItem('fc_theme', 'light');
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', onScroll);
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search]);

  const openSearch = () => {
    if (!searchDialog.current?.open) searchDialog.current?.showModal();
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      searchDialog.current?.close();
      setSearchQuery('');
    }
  };

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Shop' },
    { to: '/shop?category=jewellery-sets', label: 'Sets' },
    { to: '/shop?category=earrings', label: 'Earrings' },
    { to: '/shop?category=bangles', label: 'Bangles' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ];


  const isActive = (link) => {
    if (link.to === '/') return location.pathname === '/';
    const [path, query] = link.to.split('?');
    if (location.pathname !== path) return false;
    if (!query) return location.pathname === path && !location.search;
    return location.search.includes(query);
  };

  return (
    <>
      <nav className={`nav ${scrolled ? 'scrolled' : ''}`} aria-label="Main navigation">
        <div className="nav-inner">
          <Link to="/" className="nav-logo compact-brand-link" aria-label={`${store.name} Home`}>
            <span className="brand-mark-shell">
              <img className="brand-mark-img" src={logoMarkImg} alt={`${store.name} logo`} />
            </span>
            <span className="brand-wordmark">
              <span className="brand-name">{store.name}</span>
              <span className="brand-tagline">{store.tagline}</span>
            </span>
          </Link>

          <div className="nav-links">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`nav-link ${isActive(link) ? 'active' : ''}`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="nav-actions">
            <button className="nav-icon-btn" onClick={openSearch} aria-label="Search" aria-haspopup="dialog">
              <Search size={18} />
            </button>

            <Link to="/wishlist" className="nav-icon-btn" aria-label="Wishlist" style={{ position: 'relative' }}>
              <Heart size={18} fill={wishlistCount > 0 ? 'currentColor' : 'none'} />
              {wishlistCount > 0 && <span className="cart-badge">{wishlistCount}</span>}
            </Link>

            {user ? (
              <div style={{ position: 'relative' }}>
                <button className="nav-icon-btn" onClick={() => setUserMenuOpen(!userMenuOpen)} aria-label="Account">
                  <User size={18} />
                </button>
                {userMenuOpen && (
                  <div className="account-menu">
                    <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', marginBottom: '0.25rem' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--gold)', fontWeight: 500 }}>{portfolioDemo ? 'Guest Shopper' : user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{portfolioDemo ? 'Temporary guest session' : user.email}</div>
                    </div>
                    <Link to="/profile" className="account-menu-link"><User size={14} /> My Profile</Link>
                    {user.role === 'admin' && <Link to="/admin" className="account-menu-link"><Package size={14} /> Admin Panel</Link>}
                    <Link to="/orders" className="account-menu-link"><Package size={14} /> My Orders</Link>
                    <Link to="/wishlist" className="account-menu-link"><Heart size={14} /> Wishlist</Link>
                    <button onClick={logout} className="account-menu-link danger"><LogOut size={14} /> Sign Out</button>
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

            <button className="nav-icon-btn mobile-menu-btn" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Menu" aria-expanded={mobileOpen} aria-controls="mobile-navigation">
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {portfolioDemo && <div className="portfolio-banner"><span>Sample catalogue</span><span>No real orders or payments</span></div>}
        {mobileOpen && (
          <div className="mobile-menu" id="mobile-navigation">
            <button type="button" className="nav-link atelier-mobile-search" aria-haspopup="dialog" onClick={openSearch}><Search size={17} aria-hidden="true" /> Search jewellery</button>
            {navLinks.map(link => (
              <Link key={link.to} to={link.to} className="nav-link" style={{ fontSize: '1rem', padding: '0.5rem 0' }}>
                {link.label}
              </Link>
            ))}
            <Link to="/wishlist" className="nav-link" style={{ fontSize: '1rem', padding: '0.5rem 0' }}>Wishlist</Link>
            {!user && <Link to="/auth" className="btn btn-primary" style={{ textAlign: 'center' }}>{portfolioDemo ? 'Continue as guest' : 'Sign In'}</Link>}
          </div>
        )}
      </nav>

      <dialog ref={searchDialog} className="atelier-search-dialog" aria-labelledby="site-search-title" onClick={event => { if (event.target === event.currentTarget) searchDialog.current?.close(); }}>
        <div className="atelier-search-dialog-inner">
          <div className="atelier-search-dialog-head">
            <h2 id="site-search-title">Find your piece.</h2>
            <button type="button" aria-label="Close search" onClick={() => searchDialog.current?.close()}><X size={22} aria-hidden="true" /></button>
          </div>
          <form onSubmit={handleSearch}>
            <label htmlFor="site-search-input">Search by name or exact product code</label>
            <div>
              <input type="search" id="site-search-input" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Necklace, bangles, earrings…" maxLength={120} autoFocus required />
              <button type="submit" aria-label="Search jewellery"><Search size={19} aria-hidden="true" /></button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
};

export default Navbar;
