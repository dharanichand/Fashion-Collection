import React, { createContext, useContext, useEffect, useState } from 'react';
import API from '../api';

// Shop details + delivery rules come from the backend (.env), so the owner never edits code.
const DEFAULTS = {
  store: { name: 'Fashion Collections', tagline: 'Rolled Gold Jewellery', phone: '', whatsapp: '', email: '', address: '', instagram: '', facebook: '', returnDays: 7 },
  shipping: { charge: 79, freeAbove: 999 },
  cod: { enabled: true, fee: 0, maxAmount: 10000 },
  razorpayEnabled: false,
  portfolioDemo: false,
  configError: false,
  googleClientId: null,
  shopperGoogleEnabled: false,
  accountMailEnabled: false,
  uploadEnabled: false,
};

const StoreContext = createContext({ ...DEFAULTS, loaded: false });

export const StoreProvider = ({ children }) => {
  const [cfg, setCfg] = useState({ ...DEFAULTS, loaded: false });

  useEffect(() => {
    let alive = true;
    API.get('/config')
      .then((res) => alive && setCfg({ ...DEFAULTS, ...res.data, loaded: true }))
      .catch(() => alive && setCfg({ ...DEFAULTS, loaded: true, configError: true }));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (cfg.store?.name) document.title = `${cfg.store.name} | ${cfg.store.tagline || 'Jewellery'}`;
  }, [cfg.store]);

  return <StoreContext.Provider value={cfg}>{children}</StoreContext.Provider>;
};

export const useStore = () => useContext(StoreContext);

// Helpers
export const waLink = (store, text) => {
  const n = (store.whatsapp || '').replace(/\D/g, '');
  if (!n) return null;
  return `https://wa.me/${n.length === 10 ? '91' + n : n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
