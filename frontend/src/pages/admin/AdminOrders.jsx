import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { adminAPI, inr, errMsg } from '../../adminApi';
import { useApp } from '../../context/AppContext';

const STATUSES = ['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const statusCls = (s) => (s === 'delivered' ? 'ok' : s === 'cancelled' ? 'bad' : s === 'placed' ? 'warn' : '');
const payLabel = (o) => (o.paymentMethod === 'cod' ? (o.paymentInfo?.status === 'paid' ? 'COD · Paid' : 'COD · Collect') : `Online · ${o.paymentInfo?.status}`);
const payCls = (o) => (o.paymentInfo?.status === 'paid' || o.paymentInfo?.status === 'refunded' ? 'ok' : o.paymentInfo?.status === 'failed' ? 'bad' : 'warn');
const waLink = (phone, text) => {
  const d = String(phone || '').replace(/\D/g, '');
  return `https://wa.me/${d.length === 10 ? '91' + d : d}?text=${encodeURIComponent(text || '')}`;
};

function Detail({ id, onChanged }) {
  const { showToast } = useApp();
  const navigate = useNavigate();
  const [o, setO] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);

  const fill = (order) => { setO(order); setForm({ orderStatus: order.orderStatus, courier: order.courier || '', trackingNumber: order.trackingNumber || '', adminNotes: order.adminNotes || '' }); };
  useEffect(() => { setO(null); adminAPI.order(id).then((r) => fill(r.data.order)).catch((e) => showToast(errMsg(e), 'error')); }, [id, showToast]);

  const save = async (extra = {}, msg = 'Order updated') => {
    setBusy(true);
    try {
      const { data } = await adminAPI.updateOrder(id, { ...form, ...extra });
      fill({ ...o, ...data.order, user: o.user }); showToast(msg, 'success'); onChanged?.();
    } catch (e) { showToast(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  const cancel = () => {
    if (!window.confirm('Cancel this order? Stock is returned, and online payments are refunded.')) return;
    const reason = window.prompt('Reason for cancelling (optional):') ?? null;
    if (reason === null) return;
    save({ orderStatus: 'cancelled', cancelReason: reason || undefined }, 'Order cancelled');
  };

  if (!o) return <div className="loading-screen" style={{ minHeight: 200 }}><div className="spinner" /></div>;
  const a = o.shippingAddress || {};
  const done = o.orderStatus === 'cancelled';
  const msg = `Hello ${a.name}, regarding your order ${o.orderNumber}`;

  return (
    <div>
      <button className="adm-link" onClick={() => navigate('/admin/orders')} style={{ marginBottom: '.75rem' }}>← All orders</button>
      <div className="adm-card" style={{ marginBottom: '1rem' }}>
        <div className="adm-row" style={{ borderBottom: 0 }}>
          <div className="grow"><h1 className="display-sm">{o.orderNumber}</h1><div className="sub">{new Date(o.createdAt).toLocaleString('en-IN')}</div></div>
          <div style={{ textAlign: 'right' }}><strong style={{ fontSize: '1.3rem', color: 'var(--gold)' }}>{inr(o.totalAmount)}</strong><div><span className={`adm-badge ${statusCls(o.orderStatus)}`}>{o.orderStatus}</span></div></div>
        </div>
        {o.adminNotes?.includes('⚠️') && <p className="adm-err" style={{ marginTop: '.5rem' }}>{o.adminNotes}</p>}
      </div>

      <div className="adm-grid adm-two">
        <div className="adm-card">
          <h2 className="adm-h">Items</h2>
          {o.items.map((i) => (
            <div className="adm-row" key={i._id || i.name}>
              {i.image ? <img className="adm-thumb" src={i.image} alt="" /> : <div className="adm-thumb" />}
              <div className="grow">{i.name}<div className="sub">{i.sku} · {inr(i.price)} × {i.quantity}</div></div><strong>{inr(i.price * i.quantity)}</strong>
            </div>
          ))}
          <div className="sub" style={{ marginTop: '.75rem' }}>
            Subtotal {inr(o.subtotal)} · Shipping {o.shippingCharge ? inr(o.shippingCharge) : 'Free'}{o.codFee ? ` · COD fee ${inr(o.codFee)}` : ''}
          </div>
          {o.notes && <p style={{ marginTop: '.75rem' }}><span className="sub">Customer note:</span> {o.notes}</p>}
        </div>

        <div className="adm-card">
          <h2 className="adm-h">Customer & delivery</h2>
          <p><strong>{a.name}</strong></p>
          <p>{a.street}, {a.city}, {a.state} – {a.pincode}</p>
          <p style={{ margin: '.5rem 0' }}>📞 <a className="adm-link" href={`tel:${a.phone}`}>{a.phone}</a></p>
          {o.user?.email && <p className="sub">{o.user.email}</p>}
          <a className="btn btn-outline adm-sm" style={{ marginTop: '.75rem' }} href={waLink(a.phone, msg)} target="_blank" rel="noreferrer">WhatsApp customer</a>
          <h2 className="adm-h" style={{ marginTop: '1.25rem' }}>Payment</h2>
          <p><span className={`adm-badge ${payCls(o)}`}>{payLabel(o)}</span></p>
          {o.paymentInfo?.razorpayPaymentId && <p className="sub" style={{ marginTop: '.4rem' }}>Razorpay: {o.paymentInfo.razorpayPaymentId}</p>}
          {o.paymentInfo?.status === 'refund_pending' && <p className="adm-err">Refund pending — refund manually in the Razorpay dashboard.</p>}
          {o.paymentMethod === 'cod' && o.paymentInfo?.status !== 'paid' && !done && (
            <button className="btn btn-outline adm-sm" style={{ marginTop: '.6rem' }} disabled={busy} onClick={() => save({ markCodPaid: true }, 'Marked as paid')}>Mark COD as paid</button>
          )}
        </div>

        <div className="adm-card">
          <h2 className="adm-h">Update order</h2>
          <div className="adm-form" style={{ gridTemplateColumns: '1fr' }}>
            <div><label>Status</label>
              <select className="adm-sel" disabled={done} value={form.orderStatus} onChange={(e) => setForm({ ...form, orderStatus: e.target.value })}>
                {STATUSES.filter((s) => s !== 'cancelled' || done).map((s) => <option key={s} value={s}>{s}</option>)}
              </select></div>
            <div><label>Courier</label><input className="adm-in" value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} placeholder="e.g. India Post, DTDC" /></div>
            <div><label>Tracking number</label><input className="adm-in" value={form.trackingNumber} onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })} /></div>
            <div><label>Private notes</label><textarea className="adm-ta" value={form.adminNotes} onChange={(e) => setForm({ ...form, adminNotes: e.target.value })} /></div>
          </div>
          <div className="adm-toolbar" style={{ marginTop: '.75rem', marginBottom: 0 }}>
            <button className="btn btn-primary adm-sm" disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : 'Save'}</button>
            {!done && <button className="btn btn-outline adm-sm adm-danger" disabled={busy} onClick={cancel}>Cancel order</button>}
          </div>
        </div>

        <div className="adm-card">
          <h2 className="adm-h">History</h2>
          <div className="adm-timeline">
            {(o.statusHistory || []).slice().reverse().map((h, i) => (
              <div key={i}><strong style={{ textTransform: 'capitalize' }}>{h.status}</strong> <span className="sub">{new Date(h.at).toLocaleString('en-IN')}</span>{h.note && <div className="sub">{h.note}</div>}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrders() {
  const { id } = useParams();
  const { showToast } = useApp();
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') || '';
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminAPI.orders({ status: status || undefined, search: q || undefined, page, limit: 20 });
      setOrders(data.orders); setPagination(data.pagination);
    } catch (e) { showToast(errMsg(e, 'Could not load orders'), 'error'); } finally { setLoading(false); }
  }, [status, q, page, showToast]);
  useEffect(() => { if (!id) load(); }, [load, id]);

  if (id) return <Detail id={id} />;

  const setStatus = (s) => { const n = new URLSearchParams(sp); if (s) n.set('status', s); else n.delete('status'); setSp(n); setPage(1); };

  return (
    <>
      <div className="adm-tabs" style={{ borderBottom: 0, paddingBottom: 0 }}>
        {['', ...STATUSES].map((s) => <button key={s || 'all'} className={`adm-tab ${status === s ? 'active' : ''}`} onClick={() => setStatus(s)} style={{ textTransform: 'capitalize' }}>{s || 'All'}</button>)}
      </div>
      <div className="adm-toolbar"><input className="adm-in" placeholder="Search order no, name, phone, email…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>

      <div className="adm-card">
        {loading ? <div className="loading-screen" style={{ minHeight: 200 }}><div className="spinner" /></div>
          : !orders.length ? <p>No orders found.</p>
          : orders.map((o) => (
            <Link key={o._id} to={`/admin/orders/${o._id}`} className="adm-orow">
              <div><strong>{o.orderNumber}</strong><div className="sub">{new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.shippingAddress?.name}</div></div>
              <div className="mid"><span className={`adm-badge ${payCls(o)}`}>{payLabel(o)}</span> <span className={`adm-badge ${statusCls(o.orderStatus)}`}>{o.orderStatus}</span></div>
              <div className="r"><strong>{inr(o.totalAmount)}</strong><div className="sub">{o.items?.length} item(s)</div></div>
            </Link>
          ))}
      </div>

      {pagination.pages > 1 && (
        <div className="adm-pager">
          <button className="btn btn-outline adm-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span>Page {pagination.page} of {pagination.pages} · {pagination.total} orders</span>
          <button className="btn btn-outline adm-sm" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </>
  );
}
