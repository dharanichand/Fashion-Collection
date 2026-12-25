import { authAPI } from '../api';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext();
function savedUser(){try{return JSON.parse(sessionStorage.getItem('fc_user'));}catch{return null;}}
function savedList(name,id){try{const x=JSON.parse(localStorage.getItem('fc_'+name+'_'+(id||'guest')));return Array.isArray(x)?x:[];}catch{return [];}}


export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    return savedUser();
  });
  const [cart, setCart] = useState(() => {
    return savedList('cart',savedUser()?.id);
  });
  const [wishlist, setWishlist] = useState(() => {
    return savedList('wishlist',savedUser()?.id);
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    localStorage.removeItem('fc_token');localStorage.removeItem('fc_user');
    const expire = () => {setUser(null);setCart(savedList('cart'));setWishlist(savedList('wishlist'));};
    window.addEventListener('fc-session-expired', expire);
    return () => window.removeEventListener('fc-session-expired', expire);
  }, []);

  useEffect(() => {
    localStorage.setItem('fc_cart_'+(user?.id||'guest'),JSON.stringify(cart));
  }, [cart,user?.id]);

  useEffect(() => {
    localStorage.setItem('fc_wishlist_'+(user?.id||'guest'),JSON.stringify(wishlist));
  }, [wishlist,user?.id]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const login = (data) => {
    if(data.user.id!==user?.id){
      const owned=savedList('cart',data.user.id);const wishes=savedList('wishlist',data.user.id);
      if(!user){for(const item of cart){if(!owned.some(v=>v._id===item._id)) owned.push(item);}for(const item of wishlist){if(!wishes.some(v=>v._id===item._id))wishes.push(item);}}
      setCart(owned);setWishlist(wishes);localStorage.removeItem('fc_cart_guest');localStorage.removeItem('fc_wishlist_guest');
    }
    setUser(data.user);
    localStorage.removeItem('fc_token');
    sessionStorage.setItem('fc_user', JSON.stringify(data.user));
  };

  const logout = async () => {
    try { await authAPI.logout(); } catch { return showToast('Could not sign out. Try again.', 'error'); }
    setUser(null);setCart(savedList('cart'));setWishlist(savedList('wishlist'));
    localStorage.removeItem('fc_token');
    sessionStorage.removeItem('fc_user');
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
