import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingBag, Heart, Share2, Star, Shield, Truck, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { productsAPI } from '../api';
import { useApp } from '../context/AppContext';
import { useStore, waLink } from '../context/StoreContext';
import { categoryLabel } from '../config/categories';
import { Stars } from '../components/ProductCard';
import ProductCard from '../components/ProductCard';

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [activeTab, setActiveTab] = useState('description');
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [submitting, setSubmitting] = useState(false);
  const { addToCart, cart, user, showToast, toggleWishlist, isWishlisted } = useApp();
  const { store, shipping, portfolioDemo, loaded, configError } = useStore();
  const publicPresentation = portfolioDemo || !loaded || !!configError;

  useEffect(() => {
    const request=new AbortController();let alive=true;
    setLoading(true);setProduct(null);setRelated([]);
    productsAPI.getOne(id,{signal:request.signal}).then(({data})=>{
      if(!alive)return;setProduct(data.product);setActiveImg(0);setQty(1);setActiveTab('description');setLoading(false);
      return productsAPI.getAll({pagination:'cursor',category:data.product.category,limit:5},{signal:request.signal}).then(rel=>{
        if(alive)setRelated(rel.data.products?.filter(p=>p._id!==id)||[]);
      }).catch(()=>{});
    }).catch(()=>{if(alive)setLoading(false);});
    return ()=>{alive=false;request.abort();};
  }, [id]);

  const handleAddToCart = () => {
    const inCart = cart.find((i) => i._id === product._id)?.quantity || 0;
    const room = Math.min(10,product.stock) - inCart;
    if (room <= 0) return showToast(`You already have all ${product.stock} available in your cart`, 'info');
    addToCart(product, Math.min(qty, room));
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!user) { showToast('Please login to submit a review', 'error'); return; }
    setSubmitting(true);
    try {
      await productsAPI.addReview(id, reviewForm);
      showToast('Review submitted!', 'success');
      const res = await productsAPI.getOne(id);
      setProduct(res.data.product);
      setReviewForm({ rating: 5, comment: '' });
    } catch (err) {
      showToast(err.response?.data?.message || 'Error submitting review', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const discount = product?.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  if (loading) return <div className="loading-screen" style={{ marginTop: '80px' }}><div className="spinner" /></div>;
  if (!product) return <div style={{ padding: '8rem 0', textAlign: 'center', marginTop: '80px' }}>Product not found</div>;

  const images = product.images?.length > 0
    ? product.images
    : [{ url: '/atelier-art.svg' }];
  const wished = isWishlisted(product._id);

  return (
    <div style={{ paddingTop: '80px' }}>
      <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
        {/* Breadcrumb */}
        <nav className="pd-crumbs">
          <Link to="/" style={{ color: 'var(--text-muted)', transition: 'color 0.2s' }} onMouseOver={e => e.currentTarget.style.color='var(--gold)'} onMouseOut={e => e.currentTarget.style.color='var(--text-muted)'}>Home</Link>
          <ChevronRight size={12} />
          <Link to="/shop" style={{ color: 'var(--text-muted)', transition: 'color 0.2s' }} onMouseOver={e => e.currentTarget.style.color='var(--gold)'} onMouseOut={e => e.currentTarget.style.color='var(--text-muted)'}>Shop</Link>
          <ChevronRight size={12} />
          <span style={{ color: 'var(--off-white)' }} className="pd-crumb-current">{product.name}</span>
        </nav>

        {/* Product Layout */}
        <div className="pd-grid">
          {/* Images */}
          <div className="pd-gallery">
            <div style={{ position: 'relative', aspectRatio: '3/4', overflow: 'hidden', borderRadius: 'var(--radius-lg)', background: 'var(--black-4)', marginBottom: '1rem' }}>
              <img
                src={images[activeImg]?.url}
                alt={images[activeImg]?.alt || product.name}
                onError={e=>{if (!e.currentTarget.src.endsWith('/atelier-art.svg')) e.currentTarget.src='/atelier-art.svg';}}
                style={{ width: '100%', height: '100%', objectFit: portfolioDemo ? 'contain' : 'cover', background: portfolioDemo ? '#e7d1b4' : undefined }}
              />
              {images.length > 1 && (
                <>
                  <button aria-label="Previous image" onClick={() => setActiveImg(p => (p - 1 + images.length) % images.length)}
                    style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', background: 'rgba(10,10,10,0.7)', border: '1px solid var(--border)', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--off-white)', cursor: 'pointer' }}>
                    <ChevronLeft size={18} />
                  </button>
                  <button aria-label="Next image" onClick={() => setActiveImg(p => (p + 1) % images.length)}
                    style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', background: 'rgba(10,10,10,0.7)', border: '1px solid var(--border)', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--off-white)', cursor: 'pointer' }}>
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto' }}>
                {images.map((img, i) => (
                  <button key={i} aria-label={`Show image ${i+1}`} aria-pressed={i===activeImg} onClick={() => setActiveImg(i)}
                    style={{ width: '72px', height: '90px', flexShrink: 0, border: `2px solid ${i === activeImg ? 'var(--gold)' : 'transparent'}`, borderRadius: 'var(--radius)', overflow: 'hidden', cursor: 'pointer' }}>
                    <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div>
            {product.ratings?.count > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <Stars rating={product.ratings.average} />
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {product.ratings.average.toFixed(1)} ({product.ratings.count} reviews)
                </span>
              </div>
            )}

            <h1 className="display-md" style={{ marginBottom: '0.5rem' }}>{product.name}</h1>
            {product.variants?.length>1&&<div aria-label="Available variants"><p className="input-label">Size / variant</p><div style={{display:'flex',gap:'.5rem',flexWrap:'wrap'}}>{product.variants.map(v=><Link key={v._id} to={`/product/${v._id}`} aria-current={String(v._id)===String(product._id)?'page':undefined} className={`btn btn-outline${String(v._id)===String(product._id)?' active':''}`}>{v.variantLabel}{v.stock<=0?' · Sold out':''}</Link>)}</div></div>}
            <p style={{color:'var(--text-muted)', fontSize:'0.85rem', marginBottom:'0.8rem'}}>SKU: {product.sku || product._id}</p>

            <div className="price-tag" style={{ marginBottom: '1.5rem' }}>
              <span className="price-main">₹{product.price.toLocaleString('en-IN')}</span>
              {product.originalPrice && (
                <span className="price-strike">₹{product.originalPrice.toLocaleString('en-IN')}</span>
              )}
              {discount > 0 && <span className="discount-badge">{discount}% OFF</span>}
            </div>

            <p style={{ color: 'var(--text-light)', lineHeight: 1.75, marginBottom: '2rem', fontSize: '0.95rem' }}>
              {product.description}
            </p>

            {/* Meta */}
            {(product.material || product.color?.length || product.goldPolish) && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem', marginBottom: '2rem', padding: '1.25rem', background: 'var(--black-3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
                {product.material && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>{portfolioDemo ? 'Material style' : 'Material'}</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{portfolioDemo ? product.material.replace(/ \(sample\)$/i,'') : product.material}</div>
                  </div>
                )}
                {product.color?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Colors</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.color.join(', ')}</div>
                  </div>
                )}
                {product.occasion?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Occasion</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.occasion.join(', ')}</div>
                  </div>
                )}
                {product.goldPolish && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Gold polish</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.goldPolish}</div>
                  </div>
                )}
                {product.warranty && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Guarantee</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.warranty}</div>
                  </div>
                )}
                {product.weight && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Weight</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.weight}</div>
                  </div>
                )}
                {product.dimensions && (
                  <div>
                    <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Size</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--off-white)' }}>{product.dimensions}</div>
                  </div>
                )}
                <div>
                  <div style={{ fontSize: '0.68rem', letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Availability</div>
                  <div style={{ fontSize: '0.88rem', color: product.stock > 0 ? '#27AE60' : '#E74C3C' }}>
                    {product.stock > 0 ? (product.stock <= 3 ? `Only ${product.stock} left` : 'In Stock') : 'Out of Stock'}
                  </div>
                </div>
              </div>
            )}

            {/* Qty + Add to Cart */}
            <div className="pd-buy">
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
                <button aria-label="Decrease quantity" onClick={() => setQty(q => Math.max(1, q - 1))} style={{ padding: '0.7rem 1rem', color: 'var(--off-white)', fontSize: '1.1rem', background: 'transparent', border: 'none', cursor: 'pointer', borderRight: '1px solid var(--border)' }}>−</button>
                <span style={{ padding: '0 1.25rem', minWidth: '48px', textAlign: 'center', fontSize: '0.95rem' }}>{qty}</span>
                <button aria-label="Increase quantity" onClick={() => setQty(q => Math.min(10,product.stock, q + 1))} style={{ padding: '0.7rem 1rem', color: 'var(--off-white)', fontSize: '1.1rem', background: 'transparent', border: 'none', cursor: 'pointer', borderLeft: '1px solid var(--border)' }}>+</button>
              </div>
              <button
                className="btn btn-primary"
                style={{ flex: 1, gap: '0.5rem', whiteSpace: 'nowrap' }}
                onClick={handleAddToCart}
                disabled={product.stock === 0}
              >
                <ShoppingBag size={16} /> Add to Cart
              </button>
              <button
                className={`nav-icon-btn wishlist-heart ${wished ? 'active' : ''}`}
                onClick={() => toggleWishlist(product)}
                style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: '46px', height: '46px' }}
                aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              >
                <Heart size={18} fill={wished ? 'currentColor' : 'none'} />
              </button>
            </div>
            {waLink(store, `Hi ${store.name}, I'm interested in "${product.name}" (${product.sku || product._id}). Is it available?`) && (
              <a className="btn btn-outline" style={{ width: '100%', marginBottom: '1.5rem' }} target="_blank" rel="noreferrer"
                href={waLink(store, `Hi ${store.name}, I'm interested in "${product.name}" (${product.sku || product._id}). Is it available?`)}>
                Ask about this on WhatsApp
              </a>
            )}

            {/* Trust */}
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', padding: '1.25rem 0', borderTop: '1px solid var(--border)', marginTop: '0.5rem' }}>
              {[
                [Shield, publicPresentation ? 'Design details' : 'Quality checked'],
                [publicPresentation ? ShoppingBag : Truck, publicPresentation ? 'View checkout estimate' : `Free delivery above ₹${shipping.freeAbove}`],
                [RefreshCw, publicPresentation ? 'Order history' : `${store.returnDays}-day returns`]
              ].map(([Icon, text]) => (
                <div key={text} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  <Icon size={13} color="var(--gold)" /> {text}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ marginTop: '4rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '2rem', marginBottom: '2rem' }}>
          {[['description', 'Description'], ['reviews', `Reviews (${product.reviews?.length || 0})`], ['care', 'Care Guide']].map(([tab, label]) => (
            <button
              key={tab}
              aria-pressed={activeTab===tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '0.75rem 0', border: 'none', background: 'none', cursor: 'pointer',
                fontSize: '0.85rem', letterSpacing: '0.05em',
                color: activeTab === tab ? 'var(--gold)' : 'var(--text-muted)',
                borderBottom: `2px solid ${activeTab === tab ? 'var(--gold)' : 'transparent'}`,
                marginBottom: '-1px', transition: 'all 0.2s'
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'description' && (
          <div style={{ maxWidth: '700px', color: 'var(--text-light)', lineHeight: 1.8, fontSize: '0.95rem' }}>
            <p>{product.description}</p>
            {product.tags?.length > 0 && (
              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {product.tags.map(tag => (
                  <span key={tag} style={{ padding: '0.25rem 0.75rem', border: '1px solid var(--border)', borderRadius: '100px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div>
            {product.reviews?.length === 0 && (
              <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{portfolioDemo ? 'Reviews are unavailable.' : 'No reviews yet. Be the first to review!'}</p>
            )}
            {product.reviews?.map((r, i) => (
              <div key={i} style={{ padding: '1.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginBottom: '1rem', background: 'var(--black-3)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', color: 'var(--off-white)' }}>{r.name}</div>
                    <div style={{ display: 'flex', gap: '2px', marginTop: '4px' }}>
                      {[...Array(5)].map((_, j) => (
                        <Star key={j} size={12} fill={j < r.rating ? 'var(--gold)' : 'none'} color={j < r.rating ? 'var(--gold)' : 'var(--charcoal)'} />
                      ))}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                </div>
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{r.comment}</p>
              </div>
            ))}

            {user && !portfolioDemo && (
              <form onSubmit={handleReview} style={{ marginTop: '2rem', padding: '2rem', background: 'var(--black-3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', marginBottom: '1.5rem' }}>Write a Review</h3>
                <div style={{ marginBottom: '1rem' }}>
                  <div className="input-label" style={{ marginBottom: '0.5rem' }}>Rating</div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {[1,2,3,4,5].map(r => (
                      <button key={r} type="button" onClick={() => setReviewForm(f => ({ ...f, rating: r }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: r <= reviewForm.rating ? 'var(--gold)' : 'var(--charcoal)' }}>★</button>
                    ))}
                  </div>
                </div>
                <div className="input-group" style={{ marginBottom: '1rem' }}>
                  <label className="input-label">Your Review</label>
                  <textarea
                    className="input"
                    rows={4}
                    placeholder="Share your experience..."
                    value={reviewForm.comment}
                    onChange={e => setReviewForm(f => ({ ...f, comment: e.target.value }))}
                    required
                    style={{ resize: 'vertical' }}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            )}
          </div>
        )}

        {activeTab === 'care' && (
          <div style={{ maxWidth: '600px', color: 'var(--text-light)', lineHeight: 1.8 }}>
            {product.careInstructions ? (
              <p>{product.careInstructions}</p>
            ) : (
              <div>
                <p style={{ marginBottom: '1rem' }}>To maintain the beauty and longevity of your {product.category} piece:</p>
                <ul style={{ listStyle: 'disc', paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <li>Store in the provided pouch or box to prevent tarnishing</li>
                  <li>Avoid contact with water, perfume, and cosmetics</li>
                  <li>Clean gently with a soft, dry cloth after each use</li>
                  <li>Keep away from direct sunlight and moisture</li>
                  <li>Remove before bathing, swimming, or engaging in physical activity</li>
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Related Products */}
        {related.length > 0 && (
          <div style={{ marginTop: '5rem' }}>
            <div className="section-header" style={{ marginBottom: '2.5rem', textAlign: 'left' }}>
              <span className="label" style={{ display: 'block', marginBottom: '0.5rem' }}>You Might Also Like</span>
              <h2 className="display-sm">Related Products</h2>
            </div>
            <div className="grid-4">
              {related.slice(0, 4).map(p => <ProductCard key={p._id} product={p} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}