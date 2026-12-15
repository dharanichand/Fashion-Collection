import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Truck, CreditCard, Banknote, ShieldCheck } from 'lucide-react';
import { orderAPI } from '../api';
import { useApp } from '../context/AppContext';
import { useStore, inr } from '../context/StoreContext';

const loadRazorpay = () => new Promise((resolve) => {
  if (window.Razorpay) return resolve(true);
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

const STATES = ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Tamil Nadu', 'Kerala', 'Maharashtra', 'Gujarat', 'Rajasthan', 'Delhi', 'Uttar Pradesh', 'Madhya Pradesh', 'West Bengal', 'Odisha', 'Bihar', 'Punjab', 'Haryana', 'Chhattisgarh', 'Jharkhand', 'Assam', 'Uttarakhand', 'Himachal Pradesh', 'Goa', 'Jammu and Kashmir', 'Other'];

export default function Checkout() {
  const { user, cart, cartTotal, clearCart, showToast } = useApp();
  const { store, shipping, cod, razorpayEnabled, loaded } = useStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState('');
  const [notes, setNotes] = useState('');
  const [address, setAddress] = useState({ name: user?.name || '', phone: user?.phone || '', street: user?.address?.street || '', city: user?.address?.city || '', state: user?.address?.state || 'Andhra Pradesh', pincode: user?.address?.pincode || '' });

  // Default to whatever the shop has switched on
  useEffect(() => {
    if (!loaded || method) return;
    setMethod(razorpayEnabled ? 'razorpay' : cod.enabled ? 'cod' : '');
  }, [loaded, razorpayEnabled, cod.enabled, method]);

  useEffect(() => {
    if (!user) navigate('/auth', { state: { from: '/checkout' }, replace: true });
  }, [user, navigate]);

  const shippingCharge = cartTotal >= shipping.freeAbove ? 0 : shipping.charge;
  const codFee = method === 'cod' ? cod.fee : 0;
  const total = cartTotal + shippingCharge + codFee;
  const codTooHigh = method === 'cod' && total > cod.maxAmount;

  const update = (key, value) => setAddress((prev) => ({ ...prev, [key]: value }));

  const finish = (order) => {
    clearCart();
    navigate(`/order-success/${order._id}`, { replace: true });
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if (!cart.length) return showToast('Your cart is empty', 'info');
    if (!method) return showToast('Please choose a payment method', 'info');
    if (!/^[6-9]\d{9}$/.test(address.phone.replace(/\D/g, '').slice(-10))) return showToast('Enter a valid 10-digit mobile number', 'error');
    if (!/^[1-9]\d{5}$/.test(address.pincode)) return showToast('Enter a valid 6-digit pincode', 'error');

    setLoading(true);
    try {
      const payload = {
        items: cart.map((i) => ({ productId: i._id, quantity: i.quantity })),
        paymentMethod: method,
        shippingAddress: { ...address, phone: address.phone.replace(/\D/g, '').slice(-10) },
        notes: notes || undefined,
      };
      const { data } = await orderAPI.checkout(payload);

      if (method === 'cod') return finish(data.order);

      const ok = await loadRazorpay();
      if (!ok) throw new Error('Could not load the payment window. Check your internet and try again.');

      const rz = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: store.name,
        description: 'Jewellery order',
        order_id: data.razorpay.orderId,
        prefill: { name: address.name, contact: address.phone, email: user.email },
        theme: { color: '#c9a24e' },
        handler: async (response) => {
          try {
            const verify = await orderAPI.verifyPayment({
              orderId: data.order._id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            finish(verify.data.order);
          } catch (err) {
            showToast(err.response?.data?.message || 'Payment received but confirmation failed. Please contact the store.', 'error');
          }
        },
        modal: { ondismiss: () => { setLoading(false); showToast('Payment cancelled. Your cart is saved.', 'info'); } },
      });
      rz.on('payment.failed', (r) => showToast(r.error?.description || 'Payment failed. Please try again.', 'error'));
      rz.open();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Could not place the order', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const methodBtn = (value, Icon, title, sub, disabled) => (
    <button type="button" disabled={disabled} onClick={() => setMethod(value)}
      className="card" style={{ textAlign: 'left', padding: '1rem 1.1rem', display: 'flex', gap: '0.9rem', alignItems: 'center', opacity: disabled ? 0.45 : 1, borderColor: method === value ? 'var(--gold)' : undefined, borderWidth: method === value ? 2 : 1, borderStyle: 'solid', cursor: disabled ? 'not-allowed' : 'pointer', width: '100%' }}>
      <Icon size={22} color="var(--gold)" />
      <span><strong style={{ display: 'block', color: 'var(--off-white)' }}>{title}</strong><small style={{ color: 'var(--text-muted)' }}>{sub}</small></span>
    </button>
  );

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container checkout-grid">
        <form className="card" onSubmit={placeOrder} style={{ padding: '2rem' }}>
          <span className="label"><ShieldCheck size={13} style={{ verticalAlign: '-2px' }} /> Secure Checkout</span>
          <h1 className="display-sm" style={{ margin: '0.75rem 0 1.5rem' }}>Delivery Details</h1>

          <div className="form-group"><label>Full name</label><input required autoComplete="name" value={address.name} onChange={(e) => update('name', e.target.value)} /></div>
          <div className="form-group"><label>Mobile number</label><input required inputMode="numeric" autoComplete="tel" maxLength={13} value={address.phone} onChange={(e) => update('phone', e.target.value)} placeholder="10-digit mobile number" /></div>
          <div className="form-group"><label>Full address</label><textarea required rows={3} autoComplete="street-address" value={address.street} onChange={(e) => update('street', e.target.value)} placeholder="House no, street, area, landmark" style={{ width: '100%' }} /></div>
          <div className="checkout-row">
            <div className="form-group"><label>City</label><input required autoComplete="address-level2" value={address.city} onChange={(e) => update('city', e.target.value)} /></div>
            <div className="form-group"><label>Pincode</label><input required inputMode="numeric" maxLength={6} autoComplete="postal-code" value={address.pincode} onChange={(e) => update('pincode', e.target.value.replace(/\D/g, ''))} /></div>
          </div>
          <div className="form-group"><label>State</label>
            <select value={address.state} onChange={(e) => update('state', e.target.value)} style={{ width: '100%' }}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="form-group"><label>Note to the shop (optional)</label><input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. bangle size 2.6, preferred colour" /></div>

          <h2 style={{ color: 'var(--off-white)', margin: '1.5rem 0 0.8rem', fontSize: '1.15rem' }}>Payment</h2>
          <div style={{ display: 'grid', gap: '0.7rem' }}>
            {methodBtn('razorpay', CreditCard, 'Pay online', 'UPI, cards, net banking, wallets', !razorpayEnabled)}
            {methodBtn('cod', Banknote, 'Cash on Delivery', cod.fee ? `₹${cod.fee} extra · pay when it arrives` : 'Pay when it arrives', !cod.enabled)}
          </div>
          {!razorpayEnabled && !cod.enabled && <p style={{ color: '#E74C3C', marginTop: '0.8rem' }}>Ordering is temporarily unavailable. Please contact {store.name}.</p>}
          {codTooHigh && <p style={{ color: '#E74C3C', marginTop: '0.8rem' }}>Cash on Delivery is available only up to {inr(cod.maxAmount)}. Please pay online for this order.</p>}

          <button className="btn btn-primary" disabled={loading || !cart.length || !method || codTooHigh} style={{ width: '100%', marginTop: '1.5rem' }}>
            {loading ? 'Please wait…' : method === 'cod' ? `Place Order · ${inr(total)}` : `Pay ${inr(total)}`}
          </button>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.8rem', textAlign: 'center' }}>
            By ordering you agree to our <Link to="/terms" style={{ color: 'var(--gold)' }}>Terms</Link> and <Link to="/shipping-returns" style={{ color: 'var(--gold)' }}>Shipping &amp; Returns</Link>.
          </p>
        </form>

        <aside className="card" style={{ padding: '2rem', height: 'fit-content' }}>
          <span className="label">Your Order</span>
          <h2 style={{ color: 'var(--off-white)', margin: '1rem 0' }}>Summary</h2>
          {!cart.length ? <p>Your cart is empty. <Link to="/shop" style={{ color: 'var(--gold)' }}>Shop now</Link></p> : cart.map((item) => (
            <div key={item._id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '0.8rem 0', borderBottom: '1px solid var(--border)' }}>
              <span>{item.name} × {item.quantity}</span>
              <strong>{inr(item.price * item.quantity)}</strong>
            </div>
          ))}
          <div style={{ marginTop: '1rem', display: 'grid', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><strong>{inr(cartTotal)}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span><Truck size={14} style={{ verticalAlign: '-2px' }} /> Delivery</span><strong>{shippingCharge ? inr(shippingCharge) : 'Free'}</strong></div>
            {codFee > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>COD fee</span><strong>{inr(codFee)}</strong></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', color: 'var(--gold)', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}><span>Total</span><strong>{inr(total)}</strong></div>
            {shippingCharge > 0 && <small style={{ color: 'var(--text-muted)' }}>Add {inr(shipping.freeAbove - cartTotal)} more for free delivery.</small>}
          </div>
        </aside>
      </div>
    </main>
  );
}
