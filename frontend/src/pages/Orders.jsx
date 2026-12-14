import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { paymentAPI } from '../api';
import { useApp } from '../context/AppContext';

export default function Orders() {
  const { user, showToast } = useApp();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!user) { setLoading(false); return; }
      try {
        const res = await paymentAPI.getMyOrders();
        setOrders(res.data.orders || []);
      } catch (err) { showToast(err.response?.data?.message || 'Could not load orders', 'error'); }
      finally { setLoading(false); }
    };
    load();
  }, [user, showToast]);

  if (!user) return <main className="section" style={{ paddingTop: '8rem' }}><div className="container"><h1 className="display-sm">Please login to view orders</h1><Link to="/auth" className="btn btn-primary">Login</Link></div></main>;

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container">
        <span className="label">Account</span>
        <h1 className="display-md" style={{ margin: '1rem 0 2rem' }}>My Orders</h1>
        {loading ? <div className="loading-screen"><div className="spinner" /></div> : !orders.length ? (
          <div className="card" style={{ padding: '2rem' }}>No orders yet. <Link to="/shop" style={{ color: 'var(--gold)' }}>Start shopping</Link>.</div>
        ) : orders.map(order => (
          <div className="card" key={order._id} style={{ padding: '1.5rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div><strong style={{ color: 'var(--gold)' }}>Order #{order._id.slice(-8).toUpperCase()}</strong><p>{new Date(order.createdAt).toLocaleString()}</p></div>
              <div><strong>₹{order.totalAmount?.toLocaleString('en-IN')}</strong><p>Status: {order.orderStatus}</p></div>
            </div>
            <div style={{ marginTop: '1rem' }}>{order.items?.map(i => <div key={i._id || i.name}>{i.name} × {i.quantity}</div>)}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
