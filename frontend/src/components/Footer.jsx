import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Facebook, MessageCircle } from 'lucide-react';
import { useStore, waLink } from '../context/StoreContext';
const logoImg = '/fashion-logo-transparent.png';

const Footer = () => {
  const { store } = useStore();
  const wa = waLink(store);
  const row = { display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-muted)', fontSize: '0.85rem' };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="logo-wrap footer-logo-wrap">
              <img className="footer-logo-img" src={logoImg} alt={store.name} />
            </div>
            <p>Beautiful rolled gold jewellery for weddings, festivals and everyday wear — carefully chosen and packed with love.</p>
            <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {store.phone && <a href={`tel:${store.phone.replace(/\s/g, '')}`} style={row}><Phone size={14} color="var(--gold)" /> <span>{store.phone}</span></a>}
              {store.email && <a href={`mailto:${store.email}`} style={row}><Mail size={14} color="var(--gold)" /> <span>{store.email}</span></a>}
              {store.address && <div style={row}><MapPin size={14} color="var(--gold)" /> <span>{store.address}</span></div>}
            </div>
          </div>

          <div className="footer-col">
            <h4>Shop</h4>
            <ul>
              <li><Link to="/shop?category=jewellery-sets">Jewellery Sets</Link></li>
              <li><Link to="/shop?category=necklace">Necklaces</Link></li>
              <li><Link to="/shop?category=earrings">Earrings</Link></li>
              <li><Link to="/shop?category=bangles">Bangles</Link></li>
              <li><Link to="/shop?category=rings">Rings</Link></li>
              <li><Link to="/shop?category=bridal-sets">Bridal Sets</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Help</h4>
            <ul>
              <li><Link to="/shipping-returns">Shipping &amp; Returns</Link></li>
              <li><Link to="/care">Jewellery Care</Link></li>
              <li><Link to="/orders">Track Order</Link></li>
              <li><Link to="/contact">Contact Us</Link></li>
              <li><Link to="/about">About Us</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Legal</h4>
            <ul>
              <li><Link to="/terms">Terms &amp; Conditions</Link></li>
              <li><Link to="/privacy">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} {store.name}. All rights reserved.</p>
          <div className="social-links">
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="social-link" aria-label="WhatsApp"><MessageCircle size={15} /></a>}
            {store.instagram && <a href={store.instagram} target="_blank" rel="noreferrer" className="social-link" aria-label="Instagram"><Instagram size={15} /></a>}
            {store.facebook && <a href={store.facebook} target="_blank" rel="noreferrer" className="social-link" aria-label="Facebook"><Facebook size={15} /></a>}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
