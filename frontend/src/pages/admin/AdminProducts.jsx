import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminAPI, inr, errMsg } from '../../adminApi';
import { CATEGORIES } from '../../config/categories';
import { useApp } from '../../context/AppContext';

function StockEditor({ product, onSaved }) {
  const { showToast } = useApp();
  const [val, setVal] = useState(product.stock);
  useEffect(() => setVal(product.stock), [product.stock]);
  const save = async () => {
    const n = parseInt(val, 10);
    if (Number.isNaN(n) || n < 0 || n === product.stock) return setVal(product.stock);
    try { const {data}=await adminAPI.patchProduct(product._id, { stock:n, expectedStock:product.stock,expectedRevision:product.revision||0 }); onSaved(data.product); showToast('Stock updated', 'success'); }
    catch (e) { showToast(errMsg(e), 'error'); setVal(product.stock); }
  };
  return <input className="adm-in adm-stock" type="number" min="0" value={val} onChange={(e) => setVal(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} aria-label="Stock" />;
}

export default function AdminProducts() {
  const { showToast } = useApp();
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminAPI.products({ search: q, category, stock, page, limit: 20 });
      setProducts(data.products); setPagination(data.pagination);
    } catch (e) { showToast(errMsg(e, 'Could not load products'), 'error'); }
    finally { setLoading(false); }
  }, [q, category, stock, page, showToast]);
  useEffect(() => { load(); }, [load]);

  const replace = (p) => setProducts((list) => list.map((x) => (x._id === p._id ? { ...x, ...p } : x)));

  const toggle = async (p) => {
    try { const {data}=await adminAPI.patchProduct(p._id, { isActive: !p.isActive,expectedRevision:p.revision||0 }); replace(data.product); showToast(p.isActive ? 'Hidden from store' : 'Now visible in store', 'success'); }
    catch (e) { showToast(errMsg(e), 'error'); }
  };
  const remove = async (p) => {
    if (!window.confirm(`Archive "${p.name}"? It will be hidden from the storefront.`)) return;
    try { await adminAPI.deleteProduct(p._id,p.revision||0); showToast('Product archived', 'success'); load(); }
    catch (e) { showToast(errMsg(e), 'error'); }
  };

  return (
    <>
      <div className="adm-toolbar">
        <input className="adm-in" placeholder="Search name or SKU…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="adm-sel" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select className="adm-sel" value={stock} onChange={(e) => { setStock(e.target.value); setPage(1); }}>
          <option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option>
        </select>
        <Link to="/admin/products/new" className="btn btn-primary adm-sm">+ Add product</Link>
      </div>

      <div className="adm-card">
        {loading ? <div className="loading-screen" style={{ minHeight: 200 }}><div className="spinner" /></div>
          : !products.length ? <p>No products found. <Link to="/admin/products/new" className="adm-link">Add your first product</Link>.</p>
          : products.map((p) => (
            <div key={p._id} className="adm-row wrap">
              {p.images?.[0]?.url ? <img className="adm-thumb" src={p.images[0].url} alt="" /> : <div className="adm-thumb" />}
              <div className="grow">
                <Link to={`/admin/products/${p._id}`}><strong>{p.name}</strong></Link>
                <div className="sub">{p.sku || '—'} · {CATEGORIES.find((c) => c.value === p.category)?.label || p.category}</div>
                <div>{inr(p.price)}{p.originalPrice > p.price && <span className="sub" style={{ textDecoration: 'line-through', marginLeft: 6 }}>{inr(p.originalPrice)}</span>}</div>
              </div>
              <div><div className="sub">Stock</div><StockEditor product={p} onSaved={replace} /></div>
              <button className={`adm-badge ${p.isActive ? 'ok' : 'warn'}`} onClick={() => toggle(p)} title="Click to show/hide">{p.isActive ? 'Visible' : 'Hidden'}</button>
              <Link to={`/admin/products/${p._id}`} className="btn btn-outline adm-sm">Edit</Link>
              <button className="btn btn-outline adm-sm adm-danger" onClick={() => remove(p)}>Archive</button>
            </div>
          ))}
      </div>

      {pagination.pages > 1 && (
        <div className="adm-pager">
          <button className="btn btn-outline adm-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span>Page {pagination.page} of {pagination.pages} · {pagination.total} items</span>
          <button className="btn btn-outline adm-sm" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </>
  );
}
