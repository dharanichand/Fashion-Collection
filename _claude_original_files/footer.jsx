import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Facebook, Youtube } from 'lucide-react';
import logoImg from '../assets/logo.jpeg';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="logo-wrap">
              <img src={logoImg} alt="Fashion Collections" />
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', color: 'var(--gold)' }}>Fashion Collections</div>
                <div style={{ fontSize: '0.7rem', letterSpacing: '0.12em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Jewelry & More</div>
              </div>
            </div>
            <p>Curating exquisite jewelry and handpicked sarees since 2010. Where tradition meets contemporary elegance.</p>
            <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <Phone size={14} color="var(--gold)" /> <span>+91 98765 43210</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <Mail size={14} color="var(--gold)" /> <span>hello@fashioncollections.in</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <MapPin size={14} color="var(--gold)" /> <span>Guntur, Andhra Pradesh</span>
              </div>
            </div>
          </div>

          <div className="footer-col">
            <h4>Shop</h4>
            <ul>
              <li><Link to="/shop?category=necklace">Necklaces</Link></li>
              <li><Link to="/shop?category=earrings">Earrings</Link></li>
              <li><Link to="/shop?category=bangles">Bangles</Link></li>
              <li><Link to="/shop?category=rings">Rings</Link></li>
              <li><Link to="/shop?category=anklets">Anklets</Link></li>
              <li><Link to="/shop?category=accessories">Accessories</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Sarees</h4>
            <ul>
              <li><Link to="/shop?category=silk-saree">Silk Sarees</Link></li>
              <li><Link to="/shop?category=cotton-saree">Cotton Sarees</Link></li>
              <li><Link to="/shop?category=designer-saree">Designer Sarees</Link></li>
              <li><Link to="/shop?category=bridal-saree">Bridal Sarees</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Help</h4>
            <ul>
              <li><Link to="/about">About Us</Link></li>
              <li><a href="#">Size Guide</a></li>
              <li><a href="#">Shipping Info</a></li>
              <li><a href="#">Returns & Exchange</a></li>
              <li><a href="#">Track Order</a></li>
              <li><a href="#">Contact Us</a></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2024 Fashion Collections. All rights reserved. Designed with love in India.</p>
          <div className="social-links">
            <a href="#" className="social-link"><Instagram size={15} /></a>
            <a href="#" className="social-link"><Facebook size={15} /></a>
            <a href="#" className="social-link"><Youtube size={15} /></a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;