import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, Grid, List, X } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';

const CATEGORIES = [
  { value: '', label: 'All Products' },
  { value: 'jewelry', label: 'All Jewelry' },
  { value: 'saree', label: 'All Sarees' },
  { value: 'necklace', label: 'Necklaces' },
  { value: 'earrings', label: 'Earrings' },
  { value: 'bangles', label: 'Bangles' },
  { value: 'rings', label: 'Rings' },
  { value: 'anklets', label: 'Anklets' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'silk-saree', label: 'Silk Sarees' },
  { value: 'cotton-saree', label: 'Cotton Sarees' },
  { value: 'designer-saree', label: 'Designer Sarees' },
  { value: 'bridal-saree', label: 'Bridal Sarees' },
];

const JEWELRY_FILTERS = CATEGORIES.slice(0, 9);
const SAREE_FILTERS = CATEGORIES.slice(9);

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
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const category = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'newest';
  const featured = searchParams.get('featured') || '';
  const newArrival = searchParams.get('newArrival') || '';
  const bestseller = searchParams.get('bestseller') || '';
  const page = parseInt(searchParams.get('page') || '1');

  const fetchProducts = useCallback(async ({ forceSeed = false } = {}) => {
    setLoading(true);
    try {
      if (forceSeed) {
        await productsAPI.seed();
      }

      const params = { category, search, sort, page, limit: 12 };
      if (featured) params.featured = true;
      if (newArrival) params.newArrival = true;
      if (bestseller) params.bestseller = true;

      let res = await productsAPI.getAll(params);
      let list = res.data.products || [];

      // On a fresh setup, seed once and retry automatically.
      if (list.length === 0 && !category && !search && !featured && !newArrival && !bestseller) {
        await productsAPI.seed();
        res = await productsAPI.getAll(params);
        list = res.data.products || [];
      }

      setProducts(list);
      setPagination(res.data.pagination || {});
    } catch (err) {
      console.error(err);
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
    params.delete('page');
    setSearchParams(params);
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
          <span className="label" style={{ display: 'block', marginBottom: '0.5rem' }}>Fashion Collections</span>
          <h1 className="display-md">{pageTitle}</h1>
          {pagination.total && (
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

        {/* Saree Sub-filters */}
        {(category === '' || category === 'saree' || category?.includes('saree')) && (
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', alignSelf: 'center', marginRight: '0.5rem' }}>Sarees:</span>
            {SAREE_FILTERS.map(cat => (
              <button
                key={cat.value}
                className={`filter-chip ${category === cat.value ? 'active' : ''}`}
                onClick={() => updateParam('category', cat.value)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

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
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', marginBottom: '0.5rem' }}>No products found</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Your database may be empty, or the selected filter has no items.</p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={() => fetchProducts({ forceSeed: true })}>Load Demo Products</button>
              <button className="btn btn-outline" onClick={clearFilters}>Clear Filters</button>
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