import React,{useEffect,useRef} from 'react';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useStore } from '../context/StoreContext';

const CartDrawer = () => {
  const { cart, cartOpen, setCartOpen, removeFromCart, updateQty, cartTotal, cartCount } = useApp();
  const navigate = useNavigate();
  const dialog=useRef(null);
  useEffect(()=>{
    const el=dialog.current;if(!el)return;
    if(cartOpen && !el.open)el.showModal();
    if(!cartOpen && el.open)el.close();
  },[cartOpen]);
  const { shipping: rules, portfolioDemo, loaded, configError } = useStore();
  const shipping = cartTotal >= rules.freeAbove ? 0 : rules.charge;

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  return (
    <>
      <dialog ref={dialog} aria-label="Shopping cart" onClose={()=>setCartOpen(false)} className={`drawer ${cartOpen ? 'open' : ''}`} style={{margin:0,marginLeft:'auto',maxHeight:'none',maxWidth:'100%'}}>
        <div className="drawer-header">
          <div>
            <div className="display-sm" style={{ fontSize: '1.4rem' }}>Your Cart</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </div>
          </div>
          <button className="nav-icon-btn" aria-label="Close cart" onClick={() => setCartOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
              <ShoppingBag size={48} style={{ color: 'var(--charcoal)', margin: '0 auto 1.5rem' }} />
              <div className="display-sm" style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Your cart is empty</div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '2rem' }}>
                Discover our exquisite collection
              </p>
              <Link to="/shop" className="btn btn-primary" onClick={() => setCartOpen(false)}>
                Explore Shop
              </Link>
            </div>
          ) : (
            <>
              {cart.map(item => (
                <div key={item._id} className="cart-item">
                  <img
                    src={item.images?.[0]?.url || '/atelier-art.svg'}
                    alt={item.name}
                  />
                  <div className="cart-item-info">
                    <div className="cart-item-name">{item.name}</div>
                    <div className="cart-item-price">₹{item.price.toLocaleString('en-IN')}</div>
                    <div className="qty-control">
                      <button className="qty-btn" aria-label="Decrease quantity" onClick={() => updateQty(item._id, item.quantity - 1)}>
                        <Minus size={12} />
                      </button>
                      <span className="qty-num">{item.quantity}</span>
                      <button className="qty-btn" aria-label="Increase quantity" disabled={item.quantity >= Math.min(item.stock,10)} onClick={() => updateQty(item._id, item.quantity + 1)}>
                        <Plus size={12} />
                      </button>
                      <button
                        aria-label={`Remove ${item.name} from cart`}
                        onClick={() => removeFromCart(item._id)}
                        style={{ marginLeft: 'auto', color: 'var(--text-muted)', padding: '4px', borderRadius: '2px', transition: 'color 0.2s' }}
                        onMouseOver={e => e.currentTarget.style.color = '#E74C3C'}
                        onMouseOut={e => e.currentTarget.style.color = 'var(--text-muted)'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="drawer-footer">
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                <span>Subtotal</span>
                <span>₹{cartTotal.toLocaleString('en-IN')}</span>
              </div>
              {loaded && !configError && !portfolioDemo && <>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                <span>Shipping</span>
                <span style={{ color: shipping === 0 ? '#27AE60' : 'inherit' }}>
                  {shipping === 0 ? 'FREE' : `₹${shipping}`}
                </span>
              </div>
              {shipping > 0 && (
                <div style={{ fontSize: '0.75rem', color: 'var(--gold)', marginBottom: '0.75rem' }}>
                  Add ₹{(rules.freeAbove - cartTotal).toLocaleString('en-IN')} more for free shipping
                </div>
              )}
              <div className="divider" style={{ marginBottom: '0.75rem' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--off-white)' }}>
                <span>Total</span>
                <span style={{ color: 'var(--gold)' }}>₹{(cartTotal + shipping).toLocaleString('en-IN')}</span>
              </div>
              </>}
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleCheckout}>
              Proceed to Checkout
            </button>
            <button
              className="btn btn-ghost"
              style={{ width: '100%', marginTop: '0.5rem' }}
              onClick={() => setCartOpen(false)}
            >
              Continue Shopping
            </button>
          </div>
        )}
      </dialog>
    </>
  );
};

export default CartDrawer;