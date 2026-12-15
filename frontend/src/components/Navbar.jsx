import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, Heart, User, Search, Menu, X, LogOut, Package, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useStore } from '../context/StoreContext';
const logoMarkImg = '/fashion-logo-mark.png';

const Navbar = () => {
  const { user, logout, cartCount, wishlistCount, setCartOpen } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('fc_theme') || 'light');
  const { store } = useStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('fc_theme', theme);
  }, [theme]);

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
      <nav className={`nav ${scrolled ? 'scrolled' : ''}`}>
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
            <button className="nav-icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme" title="Toggle theme">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button className="nav-icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search">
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
                      <div style={{ fontSize: '0.85rem', color: 'var(--gold)', fontWeight: 500 }}>{user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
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

            <button className="nav-icon-btn mobile-menu-btn" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Menu">
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="mobile-menu">
            {navLinks.map(link => (
              <Link key={link.to} to={link.to} className="nav-link" style={{ fontSize: '1rem', padding: '0.5rem 0' }}>
                {link.label}
              </Link>
            ))}
            <Link to="/wishlist" className="nav-link" style={{ fontSize: '1rem', padding: '0.5rem 0' }}>Wishlist</Link>
            {!user && <Link to="/auth" className="btn btn-primary" style={{ textAlign: 'center' }}>Sign In</Link>}
          </div>
        )}
      </nav>

      {searchOpen && (
        <div className="overlay" onClick={() => setSearchOpen(false)}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '600px' }}>
            <div className="label" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Search Our Collection</div>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                className="input"
                placeholder="Necklace, bangles, earrings..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                autoFocus
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-primary"><Search size={16} /></button>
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
