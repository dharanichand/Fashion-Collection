import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';
import { CATEGORIES } from '../config/categories';
import { useStore } from '../context/StoreContext';

const JEWELRY_FILTERS = [{ value: '', label: 'All Jewellery' }, ...CATEGORIES];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
];

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({});
  const [error, setError] = useState('');
  const { store } = useStore();

  const category = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'newest';
  const featured = searchParams.get('featured') || '';
  const newArrival = searchParams.get('newArrival') || '';
  const bestseller = searchParams.get('bestseller') || '';
  const page = parseInt(searchParams.get('page') || '1');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { category, search, sort, page, limit: 12 };
      if (featured) params.featured = true;
      if (newArrival) params.newArrival = true;
      if (bestseller) params.bestseller = true;
      const res = await productsAPI.getAll(params);
      setProducts(res.data.products || []);
      setPagination(res.data.pagination || {});
    } catch (err) {
      console.error(err);
      setError('Could not load products. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [category, search, sort, featured, newArrival, bestseller, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
    if (key === 'page') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => setSearchParams({});

  const hasFilters = category || search || featured || newArrival || bestseller;

  const pageTitle = category
    ? CATEGORIES.find(c => c.value === category)?.label || 'Shop'
    : featured ? 'Featured Products'
    : newArrival ? 'New Arrivals'
    : bestseller ? 'Bestsellers'
    : search ? `Search: "${search}"`
    : 'All Products';

  return (
    <div style={{ paddingTop: '80px', minHeight: '100vh' }}>
      {/* Page Header */}
      <div style={{ background: 'var(--black-2)', borderBottom: '1px solid var(--border)', padding: '3rem 0' }}>
        <div className="container">
          <span className="label" style={{ display: 'block', marginBottom: '0.5rem' }}>{store.name}</span>
          <h1 className="display-md">{pageTitle}</h1>
          {pagination.total > 0 && (
            <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', fontSize: '0.875rem' }}>
              {pagination.total} products
            </p>
          )}
        </div>
      </div>

      <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
        {/* Filter Bar */}
        <div className="filter-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginRight: 'auto', flexWrap: 'wrap', flex: 1 }}>
            {JEWELRY_FILTERS.map(cat => (
              <button
                key={cat.value}
                className={`filter-chip ${category === cat.value && !featured && !newArrival && !bestseller ? 'active' : ''}`}
                onClick={() => { clearFilters(); if (cat.value) updateParam('category', cat.value); }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {hasFilters && (
              <button
                onClick={clearFilters}
                style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer', background: 'none', border: 'none' }}
              >
                <X size={14} /> Clear
              </button>
            )}
            <select
              className="input"
              style={{ width: 'auto', padding: '0.45rem 1rem', fontSize: '0.82rem' }}
              value={sort}
              onChange={e => updateParam('sort', e.target.value)}
            >
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        {/* Special filters */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
          {[['featured', 'Featured'], ['newArrival', 'New Arrivals'], ['bestseller', 'Bestsellers']].map(([param, label]) => (
            <button
              key={param}
              className={`filter-chip ${searchParams.get(param) ? 'active' : ''}`}
              onClick={() => {
                const params = new URLSearchParams(searchParams);
                if (params.get(param)) params.delete(param);
                else params.set(param, 'true');
                setSearchParams(params);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="loading-screen"><div className="spinner" /></div>
        ) : products.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '6rem 0' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', marginBottom: '0.5rem' }}>{error ? 'Something went wrong' : 'No products found'}</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{error || (hasFilters ? 'Nothing matches these filters yet.' : 'New designs are coming soon. Please check back shortly.')}</p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {error && <button className="btn btn-primary" onClick={() => fetchProducts()}>Try again</button>}
              {hasFilters && <button className="btn btn-outline" onClick={clearFilters}>Clear Filters</button>}
            </div>
          </div>
        ) : (
          <div className="grid-4">
            {products.map(p => <ProductCard key={p._id} product={p} />)}
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '3rem' }}>
            {Array.from({ length: pagination.pages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                onClick={() => updateParam('page', p)}
                style={{
                  width: '40px', height: '40px', border: '1px solid',
                  borderColor: p === page ? 'var(--gold)' : 'var(--border)',
                  background: p === page ? 'var(--gold)' : 'transparent',
                  color: p === page ? 'var(--black)' : 'var(--text-light)',
                  borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: '0.85rem',
                  transition: 'all 0.2s'
                }}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}