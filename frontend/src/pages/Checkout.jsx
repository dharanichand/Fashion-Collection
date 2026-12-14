import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { paymentAPI } from '../api';
import { useApp } from '../context/AppContext';

const loadRazorpay = () => new Promise(resolve => {
  if (window.Razorpay) return resolve(true);
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

export default function Checkout() {
  const { user, cart, cartTotal, clearCart, showToast } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [address, setAddress] = useState({ name: user?.name || '', phone: '', street: '', city: '', state: '', pincode: '' });

  const shippingCharge = cartTotal >= 999 ? 0 : 79;
  const total = cartTotal + shippingCharge;

  const update = (key, value) => setAddress(prev => ({ ...prev, [key]: value }));

  const payNow = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please login before checkout', 'info');
      navigate('/auth');
      return;
    }
    if (!cart.length) return showToast('Your cart is empty', 'info');

    setLoading(true);
    try {
      const ok = await loadRazorpay();
      if (!ok) throw new Error('Unable to load Razorpay checkout');

      const items = cart.map(item => ({ productId: item._id, quantity: item.quantity }));
      const { data } = await paymentAPI.createOrder({ items, shippingAddress: address, shippingCharge });

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'Fashion Collections',
        description: 'Jewelry & Saree Order',
        order_id: data.razorpayOrderId,
        prefill: { name: address.name, contact: address.phone, email: user.email },
        theme: { color: '#c9a24e' },
        handler: async (response) => {
          const verify = await paymentAPI.verifyPayment({
            orderId: data.orderId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature
          });
          if (verify.data.success) {
            clearCart();
            showToast('Payment successful. Order confirmed!', 'success');
            navigate('/orders');
          }
        },
        modal: { ondismiss: () => showToast('Payment cancelled', 'info') }
      };
      new window.Razorpay(options).open();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Payment failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem' }}>
        <form className="card" onSubmit={payNow} style={{ padding: '2rem' }}>
          <span className="label">Secure Checkout</span>
          <h1 className="display-sm" style={{ margin: '0.75rem 0 2rem' }}>Shipping Details</h1>
          {['name','phone','street','city','state','pincode'].map(field => (
            <div className="form-group" key={field}>
              <label>{field === 'pincode' ? 'Pincode' : field[0].toUpperCase() + field.slice(1)}</label>
              <input required value={address[field]} onChange={e => update(field, e.target.value)} placeholder={`Enter ${field}`} />
            </div>
          ))}
          <button className="btn btn-primary" disabled={loading || !cart.length} style={{ width: '100%', marginTop: '1rem' }}>
            {loading ? 'Processing...' : `Pay ₹${total.toLocaleString('en-IN')}`}
          </button>
        </form>

        <aside className="card" style={{ padding: '2rem', height: 'fit-content' }}>
          <span className="label">Your Order</span>
          <h2 style={{ color: 'var(--off-white)', margin: '1rem 0' }}>Summary</h2>
          {!cart.length ? <p>Your cart is empty. <Link to="/shop" style={{ color: 'var(--gold)' }}>Shop now</Link></p> : cart.map(item => (
            <div key={item._id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '0.8rem 0', borderBottom: '1px solid var(--border)' }}>
              <span>{item.name} × {item.quantity}</span>
              <strong>₹{(item.price * item.quantity).toLocaleString('en-IN')}</strong>
            </div>
          ))}
          <div style={{ marginTop: '1rem', display: 'grid', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><strong>₹{cartTotal.toLocaleString('en-IN')}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Shipping</span><strong>{shippingCharge ? `₹${shippingCharge}` : 'Free'}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', color: 'var(--gold)', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}><span>Total</span><strong>₹{total.toLocaleString('en-IN')}</strong></div>
          </div>
        </aside>
      </div>
    </main>
  );
}
