import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminAPI, inr, errMsg } from '../../adminApi';

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminAPI.stats().then((r) => setS(r.data)).catch((e) => setError(errMsg(e, 'Could not load dashboard')));
  }, []);

  if (error) return <div className="adm-card adm-err">{error}</div>;
  if (!s) return <div className="loading-screen"><div className="spinner" /></div>;

  const stat = (k, v) => <div className="adm-card adm-stat" key={k}><div className="v">{v}</div><div className="k">{k}</div></div>;
  return (
    <>
      <div className="adm-grid adm-stats">
        {stat('Paid order value (30 days)', inr(s.revenue))}
        {stat('Orders (30 days)', s.orders)}
        {stat('Paid orders booked today (IST)', inr(s.todayRevenue))}
        {stat('Orders today', s.todayOrders)}
        {stat('New customers (30 days)', s.customers)}
        {stat('Products', s.productCount)}
      </div>

      <div className="adm-card" style={{ marginBottom: '1rem' }}>
        <h2 className="adm-h">Orders by status (30 days)</h2>
        <div className="adm-chips">
          {['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => (
            <Link key={st} to={`/admin/orders?status=${st}`} className="adm-chip">{st}<b>{s.byStatus?.[st] || 0}</b></Link>
          ))}
        </div>
      </div>

      <div className="adm-grid adm-two">
        <div className="adm-card">
          <h2 className="adm-h">Recent orders</h2>
          {!s.recent.length && <p className="sub">No orders yet.</p>}
          {s.recent.map((o) => (
            <Link key={o._id} to={`/admin/orders/${o._id}`} className="adm-row">
              <div className="grow"><strong>{o.orderNumber}</strong><div className="sub">{o.shippingAddress?.name} · {new Date(o.createdAt).toLocaleDateString('en-IN')}</div></div>
              <div style={{ textAlign: 'right' }}>{inr(o.totalAmount)}<div><span className="adm-badge">{o.orderStatus}</span></div></div>
            </Link>
          ))}
        </div>

        <div className="adm-card">
          <h2 className="adm-h">Low / out of stock</h2>
          {!s.lowStock.length && <p className="sub">All products are well stocked.</p>}
          {s.lowStock.map((p) => (
            <Link key={p._id} to={`/admin/products/${p._id}`} className="adm-row">
              {p.images?.[0]?.url && <img className="adm-thumb" src={p.images[0].url} alt="" />}
              <div className="grow">{p.name}<div className="sub">{p.sku}</div></div>
              <span className={`adm-badge ${p.stock === 0 ? 'bad' : 'warn'}`}>{p.stock === 0 ? 'Out' : `${p.stock} left`}</span>
            </Link>
          ))}
        </div>

        <div className="adm-card">
          <h2 className="adm-h">Top products</h2>
          {!s.topProducts.length && <p className="sub">No sales yet.</p>}
          {s.topProducts.map((p) => (
            <div key={p._id} className="adm-row">
              <div className="grow">{p.name}</div>
              <div style={{ textAlign: 'right' }}>{p.sold} sold<div className="sub">{inr(p.revenue)}</div></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
