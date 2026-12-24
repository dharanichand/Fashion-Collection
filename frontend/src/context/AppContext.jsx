import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fc_user')); } catch { return null; }
  });
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fc_cart')) || []; } catch { return []; }
  });
  const [wishlist, setWishlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fc_wishlist')) || []; } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener('fc-session-expired', expire);
    return () => window.removeEventListener('fc-session-expired', expire);
  }, []);

  useEffect(() => {
    localStorage.setItem('fc_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('fc_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const login = (data) => {
    setUser(data.user);
    localStorage.setItem('fc_token', data.token);
    localStorage.setItem('fc_user', JSON.stringify(data.user));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('fc_token');
    localStorage.removeItem('fc_user');
    showToast('Logged out successfully', 'info');
  };

  const addToCart = (product, quantity = 1) => {
    if (!product || product.stock <= 0) return showToast('This item is sold out', 'info');
    if ((cart.find(i => i._id === product._id)?.quantity || 0) >= Math.min(10, product.stock)) return showToast('Your cart is at the available quantity limit', 'info');
    setCart(prev => {
      const existing = prev.find(i => i._id === product._id);
      if (product.stock <= 0) return prev;
      const limit = Math.min(10, product.stock);
      if (existing) return prev.map(i => i._id === product._id ? { ...product, quantity: Math.min(limit, i.quantity + quantity) } : i);
      return [...prev, { ...product, quantity: Math.min(limit, quantity) }];
    });
    showToast(`${product.name} added to cart`, 'success');
    setCartOpen(true);
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(i => i._id !== id));

  const updateQty = (id, qty) => {
    if (qty < 1) return removeFromCart(id);
    setCart(prev => prev.map(i => i._id === id ? { ...i, quantity: Math.max(1, Math.min(qty, 10, i.stock)) } : i));
  };

  const clearCart = () => setCart([]);

  const isWishlisted = useCallback((id) => wishlist.some(item => item._id === id), [wishlist]);

  const toggleWishlist = useCallback((product) => {
    setWishlist(prev => {
      const exists = prev.some(item => item._id === product._id);
      if (exists) return prev.filter(item => item._id !== product._id);
      return [...prev, product];
    });
  }, []);

  const removeFromWishlist = useCallback((id) => {
    setWishlist(prev => prev.filter(item => item._id !== id));
  }, []);

  const clearWishlist = useCallback(() => {
    setWishlist([]);
  }, []);

  const cartCount = cart.reduce((a, i) => a + i.quantity, 0);
  const cartTotal = cart.reduce((a, i) => a + i.price * i.quantity, 0);
  const wishlistCount = wishlist.length;

  return (
    <AppContext.Provider value={{
      user, login, logout,
      cart, addToCart, removeFromCart, updateQty, clearCart, cartCount, cartTotal,
      cartOpen, setCartOpen,
      wishlist, wishlistCount, isWishlisted, toggleWishlist, removeFromWishlist, clearWishlist,
      toasts, showToast
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};
