import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminAPI, errMsg } from '../../adminApi';
import { CATEGORIES } from '../../config/categories';
import { useApp } from '../../context/AppContext';

const EMPTY = {
  name: '', sku: '', designSku:'',variantLabel:'',description: '', price: '', originalPrice: '', category: CATEGORIES[0]?.value || '',
  stock: 1, isActive: true, goldPolish: '', warranty: '', material: 'Rolled Gold', weight: '', dimensions: '',
  careInstructions: '', color: '', occasion: '', tags: '', featured: false, newArrival: false, bestseller: false,
  images: [],
};
const toList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function ProductForm() {
  const { id } = useParams();
  const editing = Boolean(id) && id !== 'new';
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [f, setF] = useState(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newUrl, setNewUrl] = useState('');
  const fileRef = useRef();
  const originalStock = useRef(), originalRevision=useRef(0);

  useEffect(() => {
    if (!editing) return;
    adminAPI.product(id).then(({ data }) => {
      const p = data.product;
      originalStock.current = p.stock;originalRevision.current=p.revision||0;
      setF({
        ...EMPTY, ...p,designSku:p.designSku||'',variantLabel:p.variantLabel||'',
        originalPrice: p.originalPrice ?? '', sku: p.sku || '', goldPolish: p.goldPolish || '', warranty: p.warranty || '',
        material: p.material || '', weight: p.weight || '', dimensions: p.dimensions || '', careInstructions: p.careInstructions || '',
        color: (p.color || []).join(', '), occasion: (p.occasion || []).join(', '), tags: (p.tags || []).join(', '),
        images: p.images || [],
      });
    }).catch((e) => showToast(errMsg(e, 'Could not load product'), 'error')).finally(() => setLoading(false));
  }, [id, editing, showToast]);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const bind = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value) });

  const addUrl = () => {
    const u = newUrl.trim();
    if (!u.startsWith('https://res.cloudinary.com/')) return showToast('Paste an HTTPS Cloudinary image link or upload the image.', 'error');
    set('images', [...f.images, { url: u, alt: f.name }]); setNewUrl('');
  };
  const removeImg = (i) => set('images', f.images.filter((_, x) => x !== i));
  const makeFirst = (i) => set('images', [f.images[i], ...f.images.filter((_, x) => x !== i)]);

  const onFiles = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    if(files.length>3||files.some(f=>f.size>4*1024*1024)){showToast('Upload up to three images, 4 MB each.', 'error');e.target.value='';return;}
    setUploading(true);
    try {
      const fd = new FormData();
      files.forEach((file) => fd.append('images', file));
      const { data } = await adminAPI.upload(fd);
      set('images', [...f.images, ...data.urls.map((url) => ({ url, alt: f.name }))]);
      showToast(`${data.urls.length} image(s) uploaded`, 'success');
    } catch (err) {
      showToast(`${errMsg(err, 'Upload failed')} You can paste an image link instead.`, 'error');
    } finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      name:f.name,sku:f.sku,designSku:f.designSku,variantLabel:f.variantLabel,description:f.description,
      price: Number(f.price), category: f.category, stock: Number(f.stock) || 0, isActive: f.isActive,
      material: f.material, goldPolish: f.goldPolish, warranty: f.warranty, weight: f.weight, dimensions: f.dimensions,
      careInstructions: f.careInstructions, color: toList(f.color), occasion: toList(f.occasion), tags: toList(f.tags),
      featured: f.featured, newArrival: f.newArrival, bestseller: f.bestseller,
      images: f.images.map((i) => ({ url: i.url, alt: i.alt || f.name })),
    };
    if (f.originalPrice !== '' && f.originalPrice !== null) body.originalPrice = Number(f.originalPrice);
    setSaving(true);
    try {
      if (editing) await adminAPI.updateProduct(id, {...body,expectedStock:originalStock.current,expectedRevision:originalRevision.current}); else await adminAPI.createProduct(body);
      showToast(editing ? 'Product updated' : 'Product added', 'success');
      navigate('/admin/products');
    } catch (err) { showToast(errMsg(err, 'Could not save'), 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <form onSubmit={submit}>
      <div style={{ marginBottom: '1rem' }}><Link to="/admin/products" className="adm-link">← Back to products</Link>
        <h1 className="display-sm" style={{ marginTop: '.5rem' }}>{editing ? 'Edit product' : 'Add product'}</h1></div>

      <div className="adm-card adm-form">
        <div className="full"><label>Name *</label><input className="adm-in" required minLength={2} {...bind('name')} /></div>
        <div><label>Category *</label>
          <select className="adm-sel" required {...bind('category')}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
        <div><label>SKU / Design no. *</label><input className="adm-in" required {...bind('sku')} /></div>
        <div><label>Design family SKU (optional)</label><input className="adm-in" {...bind('designSku')} /></div>
        <div><label>Variant size or label (optional)</label><input className="adm-in" {...bind('variantLabel')} /></div>
        <div><label>Selling price (₹) *</label><input className="adm-in" type="number" min="1" required {...bind('price')} /></div>
        <div><label>Original price / MRP (₹)</label><input className="adm-in" type="number" min="0" {...bind('originalPrice')} /></div>
        <div><label>Stock *</label><input className="adm-in" type="number" min="0" required {...bind('stock')} /></div>
        <div><label>Weight</label><input className="adm-in" placeholder="e.g. 25 g" {...bind('weight')} /></div>
        <div className="full"><label>Description *</label><textarea className="adm-ta" required minLength={5} {...bind('description')} /></div>
        <div><label>Gold polish</label><input className="adm-in" placeholder="e.g. 1 Gram Gold Polish" {...bind('goldPolish')} /></div>
        <div><label>Warranty / guarantee</label><input className="adm-in" placeholder="e.g. 6 months colour guarantee" {...bind('warranty')} /></div>
        <div><label>Material</label><input className="adm-in" {...bind('material')} /></div>
        <div><label>Dimensions</label><input className="adm-in" {...bind('dimensions')} /></div>
        <div className="full"><label>Care instructions</label><textarea className="adm-ta" style={{ minHeight: 60 }} {...bind('careInstructions')} /></div>
        <div><label>Colours (comma separated)</label><input className="adm-in" placeholder="Gold, Red" {...bind('color')} /></div>
        <div><label>Occasions (comma separated)</label><input className="adm-in" placeholder="Wedding, Festival" {...bind('occasion')} /></div>
        <div className="full"><label>Search tags (comma separated)</label><input className="adm-in" placeholder="bridal, temple, kundan" {...bind('tags')} /></div>
        <div className="full adm-checks">
          {[['isActive', 'Visible in store'], ['featured', 'Featured'], ['newArrival', 'New arrival'], ['bestseller', 'Bestseller']].map(([k, l]) => (
            <label key={k}><input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {l}</label>
          ))}
        </div>
      </div>

      <div className="adm-card" style={{ marginTop: '1rem' }}>
        <h2 className="adm-h">Photos</h2>
        <div className="adm-imgs">
          {f.images.map((im, i) => (
            <div className="adm-img" key={im.url + i}>
              <img src={im.url} alt="" onError={(e) => { e.currentTarget.style.opacity = .3; }} />
              {i === 0 && <span className="first">Main</span>}
              <div className="acts">{i > 0 ? <button type="button" onClick={() => makeFirst(i)}>Make main</button> : <span />}
                <button type="button" className="adm-err" onClick={() => removeImg(i)}>Remove</button></div>
            </div>
          ))}
          {!f.images.length && <p className="sub">No photos yet.</p>}
        </div>
        <div className="adm-toolbar">
          <input className="adm-in" placeholder="Paste image link (https://…)" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} />
          <button type="button" className="btn btn-outline adm-sm" onClick={addUrl}>Add link</button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onFiles} />
          <button type="button" className="btn btn-outline adm-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Uploading…' : 'Upload photos'}</button>
        </div>
      </div>

      <div className="adm-sticky">
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</button>
        <Link to="/admin/products" className="btn btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
