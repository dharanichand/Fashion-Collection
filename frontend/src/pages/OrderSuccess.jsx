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

  const cancelled=order?.orderStatus==='cancelled',pending=order?.paymentMethod==='razorpay'&&order?.paymentInfo?.status!=='paid';
  const wa = order && !cancelled&&!pending&&waLink(store, `Hi ${store.name}, I just placed order ${order.orderNumber} (${inr(order.totalAmount)}). Please confirm.`);

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
        {order && !cancelled&&!pending&& <CheckCircle2 size={64} color="#27AE60" />}
        <h1 className="display-md" style={{ margin: '1rem 0 0.5rem' }}>{error ? 'Order unavailable' : !order ? 'Checking your order…' : cancelled?'Order cancelled':pending?'Payment awaiting confirmation':portfolioDemo ? 'Sample order placed!' : 'Thank you for your order!'}</h1>
        {order ? (
          <>
            <p style={{ color: 'var(--text-light)' }}>
              Order <strong style={{ color: 'var(--gold)' }}>{order.orderNumber}</strong> · {inr(order.totalAmount)} ·{' '}
              {order.paymentMethod === 'cod' ? (portfolioDemo ? 'Simulated COD' : cancelled?'No delivery':'Pay on delivery') : order.paymentInfo?.status==='refunded'?'Refund recorded':order.paymentInfo?.status==='refund_pending'?'Refund awaiting confirmation':order.paymentInfo?.status==='paid'?'Paid online':'Payment not confirmed'}
            </p>
            <p style={{ color: 'var(--text-muted)', margin: '1rem 0 2rem' }}>
              {cancelled?(order.paymentInfo?.status==='refund_pending'?'The order will not be fulfilled. Refund confirmation is pending; check My Orders.':'This order will not be fulfilled. Check My Orders for the latest status.'):pending?'Do not pay again until you check your order status.':portfolioDemo ? 'Your sample order is saved to your temporary session. No payment or delivery will occur; the record expires after two hours.' : 'See your order details and tracking updates under My Orders.'}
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
