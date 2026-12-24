import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { orderAPI } from '../api';
import { useStore, waLink, inr } from '../context/StoreContext';

export default function OrderSuccess() {
  const { id } = useParams();
  const { store, portfolioDemo } = useStore();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => { setOrder(null); setError(false); orderAPI.get(id).then((r) => setOrder(r.data.order)).catch(() => setError(true)); }, [id]);

  const wa = order && waLink(store, `Hi ${store.name}, I just placed order ${order.orderNumber} (${inr(order.totalAmount)}). Please confirm.`);

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
        {order && <CheckCircle2 size={64} color="#27AE60" />}
        <h1 className="display-md" style={{ margin: '1rem 0 0.5rem' }}>{error ? 'Order unavailable' : !order ? 'Checking your order…' : portfolioDemo ? 'Sample order placed!' : 'Thank you for your order!'}</h1>
        {order ? (
          <>
            <p style={{ color: 'var(--text-light)' }}>
              Order <strong style={{ color: 'var(--gold)' }}>{order.orderNumber}</strong> · {inr(order.totalAmount)} ·{' '}
              {order.paymentMethod === 'cod' ? (portfolioDemo ? 'Simulated COD' : 'Pay on delivery') : 'Paid online'}
            </p>
            <p style={{ color: 'var(--text-muted)', margin: '1rem 0 2rem' }}>
              {portfolioDemo ? 'Your sample order is saved to your temporary session. No payment or delivery will occur; the record expires after two hours.' : 'See your order details and tracking updates under My Orders.'}
            </p>
          </>
        ) : <p style={{ margin: '1rem 0 2rem' }}>{error ? 'This order may have expired or belongs to a different session.' : 'Loading your order details.'}</p>}
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          {wa && <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Confirm on WhatsApp</a>}
          <Link to="/orders" className="btn btn-outline">View my orders</Link>
          <Link to="/shop" className="btn btn-ghost">Continue shopping</Link>
        </div>
      </div>
    </main>
  );
}
