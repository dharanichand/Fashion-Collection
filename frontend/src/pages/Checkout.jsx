import React, { useEffect, useRef, useState } from 'react';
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
  const { store, shipping, cod, razorpayEnabled, loaded, portfolioDemo, configError } = useStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const attempt=useRef(null), inFlight=useRef(false);
  const [method, setMethod] = useState('');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [address, setAddress] = useState({ name: user?.name || '', phone: user?.phone || '', street: user?.address?.street || '', city: user?.address?.city || '', state: user?.address?.state || 'Andhra Pradesh', pincode: user?.address?.pincode || '' });

  // Default to whatever the shop has switched on
  useEffect(() => {
    if (!loaded || method) return;
    setMethod(razorpayEnabled ? 'razorpay' : cod.enabled ? 'cod' : '');
  }, [loaded, razorpayEnabled, cod.enabled, method]);

  useEffect(() => {
    if (!user) navigate('/auth', { state: { from: '/checkout' }, replace: true });
  }, [user, navigate]);

  const quoteKey = method + ':' + cart.map(i => i._id + ':' + i.quantity).join('|');
  useEffect(() => {
    let alive = true;
    setQuote(null); setQuoteError('');
    if (user && loaded && method && cart.length) {
      orderAPI.quote({ items: cart.map(i => ({productId:i._id, quantity:i.quantity})), paymentMethod:method },user.id)
        .then(({data}) => { if(alive) setQuote({...data, key:quoteKey}); })
        .catch(err => { if(alive) setQuoteError(err.response?.data?.message || 'Could not verify your order total.'); });
    }
    return () => { alive=false; };
  }, [quoteKey, user, loaded]);
  const freshQuote = quote?.key === quoteKey ? quote : null;
  const subtotal = freshQuote?.subtotal ?? cartTotal;
  const shippingCharge = freshQuote?.shippingCharge ?? (cartTotal >= shipping.freeAbove ? 0 : shipping.charge);
  const codFee = freshQuote?.codFee ?? (method === 'cod' ? cod.fee : 0);
  const total = freshQuote?.totalAmount ?? (subtotal + shippingCharge + codFee);
  const codTooHigh = method === 'cod' && total > cod.maxAmount;

  const update = (key, value) => setAddress((prev) => ({ ...prev, [key]: value }));

  const finish = (order) => {
    let current;try{current=JSON.parse(sessionStorage.getItem('fc_user'))?.id}catch{}
    if(current!==user?.id){showToast('Your account changed. Check the order history for the correct account.','error');return}
    if(order.orderStatus==='cancelled'){attempt.current=null;sessionStorage.removeItem('fc_checkout_attempt');navigate(`/order-success/${order._id}`,{replace:true});return;}
    if(order.paymentMethod==='razorpay'&&order.paymentInfo?.status!=='paid'){showToast('Payment status is not confirmed. Check My Orders before retrying.','info');return;}
    attempt.current=null;sessionStorage.removeItem('fc_checkout_attempt');
    clearCart();
    navigate(`/order-success/${order._id}`, { replace: true });
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if(inFlight.current) return;
    if (!cart.length) return showToast('Your cart is empty', 'info');
    if (!method) return showToast('Please choose a payment method', 'info');
    if (!freshQuote) return showToast('Wait for the server to confirm your totals', 'info');
    if (!portfolioDemo && !/^[6-9]\d{9}$/.test(address.phone.replace(/\D/g, '').slice(-10))) return showToast('Enter a valid 10-digit mobile number', 'error');
    if (!portfolioDemo && !/^[1-9]\d{5}$/.test(address.pincode)) return showToast('Enter a valid 6-digit pincode', 'error');

    setLoading(true);inFlight.current=true;
    let modalOpen=false;
    try {
      const payload = {
        items: cart.map((i) => ({ productId: i._id, quantity: i.quantity })),
        paymentMethod: method,
        ...(!portfolioDemo ? { shippingAddress: { ...address, phone: address.phone.replace(/\D/g, '').slice(-10) }, notes: notes || undefined } : {}),
      };
      payload.expectedTotal=freshQuote.totalAmount;
      // Store only a hash and random key, not address or personal information.
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload))))).map(v=>v.toString(16).padStart(2,'0')).join('');
      let previous=attempt.current;
      try {previous=previous||JSON.parse(sessionStorage.getItem('fc_checkout_attempt'));} catch {}
      if (!previous || previous.hash!==hash || previous.user!==user.id) previous={hash,user:user.id,key:crypto.randomUUID()};
      attempt.current=previous;sessionStorage.setItem('fc_checkout_attempt',JSON.stringify(previous));
      payload.checkoutKey=previous.key;
      const { data } = await orderAPI.checkout(payload,user.id);

      if (data.order.orderStatus==='cancelled'||method === 'cod' || (data.order.paymentInfo?.status==='paid' && !data.razorpay)) return finish(data.order);
      if (!data.razorpay) throw new Error('Order is no longer payable. Check your order history.');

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
            },user.id);
            finish(verify.data.order);
          } catch (err) {
            showToast(err.response?.data?.message || 'Payment received but confirmation failed. Please contact the store.', 'error');
          } finally {inFlight.current=false;setLoading(false);}
        },
        modal: { ondismiss: () => { inFlight.current=false;setLoading(false); showToast('Payment cancelled. Your cart is saved.', 'info'); } },
      });
      rz.on('payment.failed', (r) => showToast(r.error?.description || 'Payment failed. Please try again.', 'error'));
      rz.open();modalOpen=true;
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Could not place the order', 'error');
    } finally {
      if(!modalOpen){setLoading(false);inFlight.current=false;}
    }
  };

  if (!user) return null;
  if (!loaded || configError) return <main className="section" style={{paddingTop:'9rem'}}><div className="container"><h1 className="display-sm">{configError?'Store unavailable':'Preparing checkout…'}</h1>{configError && <button className="btn btn-outline" onClick={()=>window.location.reload()}>Try again</button>}</div></main>;

  const methodBtn = (value, Icon, title, sub, disabled) => (
    <button type="button" disabled={disabled} onClick={() => setMethod(value)}
      className={`checkout-payment-option${method === value ? ' is-selected' : ''}`} aria-pressed={method === value}>
      <Icon size={22} aria-hidden="true" />
      <span><strong>{title}</strong><small>{sub}</small></span>
      {method === value && <ShieldCheck size={18} className="checkout-payment-check" aria-label="Selected" />}
    </button>
  );

  return (
    <main className="section checkout-page">
      <div className="container checkout-grid">
        <form className="card checkout-form" onSubmit={placeOrder}>
          <div className="checkout-heading">
            <span className="label"><ShieldCheck size={13} aria-hidden="true" /> Secure checkout</span>
            <p>{portfolioDemo ? 'Simulated checkout. No personal information or payment required.' : 'Order details appear in your account after checkout.'}</p>
          </div>
          <h1 className="display-sm">{portfolioDemo ? 'Demo checkout' : 'Delivery details'}</h1>
          {portfolioDemo ? <div className="portfolio-sample"><strong>Sample delivery address</strong><p>Demo Shopper · Fictional sample address</p><small>Automatically generated by the server; nothing will be shipped.</small></div> : <>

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

          </>}
          <fieldset className="checkout-payment">
            <legend>Payment method</legend>
            {razorpayEnabled && !portfolioDemo && methodBtn('razorpay', CreditCard, 'Pay online', 'UPI, cards, net banking, wallets', false)}
            {methodBtn('cod', Banknote, portfolioDemo ? 'Simulated Cash on Delivery' : 'Cash on Delivery', portfolioDemo ? 'No money changes hands' : cod.fee ? `${inr(cod.fee)} extra · pay when it arrives` : 'Pay when it arrives', !cod.enabled)}
          </fieldset>
          {!razorpayEnabled && !cod.enabled && <p className="checkout-alert">Ordering is temporarily unavailable. Please contact {store.name}.</p>}
          {codTooHigh && <p className="checkout-alert">Cash on Delivery is available only up to {inr(cod.maxAmount)}. {portfolioDemo ? 'Reduce your sample cart total.' : 'Please reduce the cart or select online payment if available.'}</p>}

          {quoteError && <p role="alert" className="checkout-alert">{quoteError} <button type="button" className="btn btn-ghost" onClick={()=>window.location.reload()}>Retry</button></p>}
          <button className="btn btn-primary checkout-submit" disabled={loading || !cart.length || !method || codTooHigh || !freshQuote}>
            {loading ? 'Please wait…' : !freshQuote ? 'Checking cart…' : method === 'cod' ? `${portfolioDemo ? 'Place sample order' : 'Place order'} · ${inr(total)}` : `Pay ${inr(total)}`}
          </button>
          <p className="checkout-legal">
            {portfolioDemo ? 'This is a portfolio simulation. See our' : 'By ordering you agree to our'} <Link to="/terms">Terms</Link> and <Link to="/shipping-returns">Shipping &amp; Returns</Link>.
          </p>
        </form>

        <aside className="card checkout-summary">
          <span className="label">Your Order</span>
          <h2>Summary</h2>
          {!cart.length ? <p>Your cart is empty. <Link to="/shop" style={{ color: 'var(--gold)' }}>Shop now</Link></p> : cart.map((item) => (
            <div key={item._id} className="checkout-item">
              <span>{item.name} × {item.quantity}</span>
              <strong>{inr(item.price * item.quantity)}</strong>
            </div>
          ))}
          <div className="checkout-totals">
            <div><span>Subtotal</span><strong>{inr(subtotal)}</strong></div>
            <div><span><Truck size={14} aria-hidden="true" /> Delivery</span><strong>{shippingCharge ? inr(shippingCharge) : 'Free'}</strong></div>
            {codFee > 0 && <div><span>COD fee</span><strong>{inr(codFee)}</strong></div>}
            <div className="checkout-total"><span>Total</span><strong>{inr(total)}</strong></div>
            {shippingCharge > 0 && <small>Add {inr(shipping.freeAbove - subtotal)} more for free delivery.</small>}
          </div>
          <p className="checkout-reassurance"><ShieldCheck size={16} aria-hidden="true" /> {portfolioDemo?'Sample inventory is shared for browsing and is not depleted by demo orders.':'Availability and pricing are checked again by the server when you place your order.'}</p>
        </aside>
      </div>
    </main>
  );
}
