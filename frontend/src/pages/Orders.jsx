import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { orderAPI } from '../api';
import { useApp } from '../context/AppContext';
import { useStore, waLink, inr } from '../context/StoreContext';

const STATUS_LABEL = { placed: 'Order placed', confirmed: 'Confirmed', processing: 'Being packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const COLORS = { delivered: '#27AE60', cancelled: '#E74C3C', shipped: '#3498DB' };

export default function Orders() {
  const { user, showToast } = useApp();
  const { store, portfolioDemo } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [next,setNext]=useState(null);

  const load = async (cursor) => {
    try {const {data}=await orderAPI.mine(cursor,user.id);setOrders(prev=>cursor?[...prev,...data.orders]:data.orders);setNext(data.nextCursor||null);}
    catch (err) { showToast(err.response?.data?.message || 'Could not load orders', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (user) load(); else setLoading(false); /* eslint-disable-next-line */ }, [user]);

  const cancel = async (order) => {
    const reason = portfolioDemo ? (window.confirm('Cancel this sample order?') ? 'Demo cancellation' : null) : window.prompt('Why are you cancelling? (optional)', '');
    if (reason === null) return;
    try {
      const {data}=await orderAPI.cancel(order._id,reason||undefined,user.id);
      const status=data.order.paymentInfo?.status;showToast(status==='refunded'?'Order cancelled; refund recorded by the provider.':status==='refund_pending'?'Order cancelled; refund requires confirmation. Check My Orders.':'Order cancelled.','success');
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Could not cancel', 'error'); }
  };

  if (!user) return <main className="section" style={{ paddingTop: '8rem' }}><div className="container"><h1 className="display-sm">Please login to view orders</h1><Link to="/auth" state={{ from: '/orders' }} className="btn btn-primary">Login</Link></div></main>;

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container">
        <span className="label">Account</span>
        <h1 className="display-md" style={{ margin: '1rem 0 2rem' }}>{portfolioDemo ? 'My sample orders' : 'My Orders'}</h1>{portfolioDemo && <p className="portfolio-sample">Simulated orders expire with your two-hour session. No real fulfilment or payment occurs.</p>}
        {loading ? <div className="loading-screen"><div className="spinner" /></div> : !orders.length ? (
          <div className="card" style={{ padding: '2rem' }}>No orders yet. <Link to="/shop" style={{ color: 'var(--gold)' }}>Start shopping</Link>.</div>
        ) : orders.map((order) => {
          const help = waLink(store, `Hi, I need help with order ${order.orderNumber}`);
          return (
            <div className="card" key={order._id} style={{ padding: '1.5rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div><strong style={{ color: 'var(--gold)' }}>{order.orderNumber}</strong><p style={{ color: 'var(--text-muted)' }}>{new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{inr(order.totalAmount)}</strong>
                  <p style={{ color: COLORS[order.orderStatus] || 'var(--off-white)', fontWeight: 600 }}>{STATUS_LABEL[order.orderStatus]}</p>
                  <small style={{ color: 'var(--text-muted)' }}>{order.paymentMethod === 'cod' ? (portfolioDemo ? 'Simulated COD' : order.paymentInfo?.status === 'paid' ? 'COD · paid' : 'Cash on delivery') : order.paymentInfo?.status === 'refunded' ? 'Refunded' : order.paymentInfo?.status === 'refund_pending' ? 'Refund awaiting confirmation' : order.paymentInfo?.status==='paid'?'Paid online':'Awaiting payment'}</small>
                </div>
              </div>
              <div style={{ marginTop: '1rem', display: 'grid', gap: '0.6rem' }}>
                {order.items?.map((i) => (
                  <div key={i._id || i.name} style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
                    {i.image && <img src={i.image} alt="" width={48} height={48} style={{ objectFit: 'cover', borderRadius: 4 }} />}
                    <span>{i.name} × {i.quantity}</span>
                  </div>
                ))}
              </div>
              {order.trackingNumber && <p style={{ marginTop: '1rem' }}>📦 {order.courier || 'Courier'} · Tracking: <strong>{order.trackingNumber}</strong></p>}
              <div style={{ marginTop: '1rem', display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
                {['placed', 'confirmed'].includes(order.orderStatus) && <button className="btn btn-outline" onClick={() => cancel(order)}>Cancel order</button>}
                {help && <a className="btn btn-ghost" href={help} target="_blank" rel="noreferrer">Need help? WhatsApp us</a>}
              </div>
            </div>
          );
        })}
        {next&&<button className="btn btn-outline" onClick={()=>load(next)}>Load older orders</button>}
      </div>
    </main>
  );
}
