import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Gem, Search, SlidersHorizontal, X } from 'lucide-react';
import { productsAPI } from '../api';
import ProductCard from '../components/ProductCard';
import { CATEGORIES, categoryLabel } from '../config/categories';
import { inr, useStore } from '../context/StoreContext';

const PAGE_SIZE = 24;
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];
const EDITS = [['featured', 'Featured'], ['newArrival', 'New arrivals'], ['bestseller', 'Bestsellers']];
const filterKeys = ['category', 'search', 'sort', 'featured', 'newArrival', 'bestseller', 'minPrice', 'maxPrice', 'inStock'];

export default function Shop() {
  const { categories, portfolioDemo } = useStore();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const cursor = params.get('cursor') || '';
  const queryKey = params.toString();
  const category = params.get('category') || '';
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'newest';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const categoryName = category && categoryLabel(category);
  const inStock = params.get('inStock') === 'true';
  const selectedEdits = EDITS.filter(([key]) => params.get(key) === 'true');
  const filtersCount = Number(Boolean(minPrice)) + Number(Boolean(maxPrice)) + Number(inStock);
  const allFilters = Boolean(category || search || selectedEdits.length || filtersCount);
  const history = Array.isArray(location.state?.catalogueHistory) ? location.state.catalogueHistory : [];
  const [draft, setDraft] = useState(search);
  const [priceError, setPriceError] = useState('');
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState({ status: 'loading', products: [], pagination: {}, requestKey: '' });
  const resultsRef = useRef(null);
  const focusResults = useRef(false);
  const status = state.requestKey === queryKey ? state.status : 'loading';
  const products = status === 'ready' ? state.products : [];
  const nextCursor = status === 'ready' && state.pagination.hasMore ? state.pagination.nextCursor : null;

  useEffect(() => { setDraft(search); }, [search]);
  useEffect(() => {
    const request = new AbortController();
    const url = new URLSearchParams(queryKey);
    const args = Object.fromEntries(filterKeys.filter(key => url.has(key)).map(key => [key, url.get(key)]));
    const currentCursor = url.get('cursor');
    setState({ status: 'loading', products: [], pagination: {}, requestKey: queryKey });
    productsAPI.getAll({ ...args, pagination: 'cursor', limit: PAGE_SIZE, ...(currentCursor ? { cursor: currentCursor } : {}) }, { signal: request.signal })
      .then(({ data }) => {
        if (!request.signal.aborted) setState({ status: 'ready', products: data.products || [], pagination: data.pagination || {}, requestKey: queryKey });
      })
      .catch(err => {
        if (!request.signal.aborted) setState({ status: 'error', invalidCursor: Boolean(currentCursor && err.response?.status === 400), products: [], pagination: {}, requestKey: queryKey });
      });
    return () => request.abort();
  }, [queryKey, retry]);

  useEffect(() => {
    if ((status === 'ready' || status === 'error') && focusResults.current) {
      focusResults.current = false;
      resultsRef.current?.focus({ preventScroll: true });
      resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [status]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    next.delete('cursor');
    next.delete('page');
    if (next.toString() !== params.toString()) setParams(next);
  };

  const turnPage = (token, nextHistory) => {
    const next = new URLSearchParams(params);
    token ? next.set('cursor', token) : next.delete('cursor');
    next.delete('page');
    focusResults.current = true;
    setParams(next, { state: { catalogueHistory: nextHistory } });
  };

  const clearFilters = () => {
    setDraft('');
    setPriceError('');
    setParams({});
  };

  function submitPrices(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const low = String(values.get('minPrice') || '').trim();
    const high = String(values.get('maxPrice') || '').trim();
    if (low && high && Number(low) > Number(high)) {
      setPriceError('Minimum price must be lower than or equal to maximum price.');
      return;
    }
    setPriceError('');
    update({ minPrice: low, maxPrice: high, inStock: values.has('inStock') ? 'true' : '' });
  }

  return (
    <main className="atelier atelier-shop" id="main-content" tabIndex={-1}>
      <header className="atelier-shop-hero">
        <div className="atelier-container atelier-shop-hero-grid">
          <div><span className="atelier-kicker">The jewellery edit</span><h1>{categoryName || 'The collection.'}</h1><p>Find something to wear now and keep for years.</p></div>
        </div>
      </header>

      <div className="atelier-container atelier-browse">
        <div className="atelier-browse-tools">
          <form className="atelier-search" role="search" onSubmit={event => { event.preventDefault(); update({ search: draft.trim() }); }}>
            <label htmlFor="atelier-search" className="atelier-sr">Search jewellery</label>
            <Search size={19} aria-hidden="true" />
            <input type="search" id="atelier-search" aria-describedby="atelier-search-help" placeholder="Search by name or exact SKU" maxLength={120} value={draft} onChange={event => setDraft(event.target.value)} />
            <button type="submit">Search</button>
          </form>
          <label className="atelier-sort"><span>Sort</span><select value={sort} onChange={event => update({ sort: event.target.value === 'newest' ? '' : event.target.value })}>{SORT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        </div>

        <p id="atelier-search-help" className="atelier-search-help">Try a full word or exact product code.</p>

        <div className="atelier-categories" aria-label="Jewellery categories" role="group">
          {[{ value: '', label: 'All jewellery' }, ...(portfolioDemo && categories ? categories : CATEGORIES)].map(option => (
            <button type="button" key={option.value} className="atelier-chip" aria-pressed={category === option.value} onClick={() => update({ category: option.value })}>{option.label}</button>
          ))}
        </div>

        <div className="atelier-filter-group">
          <details className="atelier-filter">
            <summary><SlidersHorizontal size={16} aria-hidden="true" /> Filters{filtersCount > 0 && <span className="atelier-filter-count">{filtersCount}</span>}</summary>
            <form onSubmit={submitPrices} key={`${minPrice}/${maxPrice}/${inStock}`} className="atelier-filter-form">
              <label>Minimum price (₹)<input type="number" name="minPrice" min="0" step="1" inputMode="numeric" defaultValue={minPrice} /></label>
              <label>Maximum price (₹)<input type="number" name="maxPrice" min="0" step="1" inputMode="numeric" defaultValue={maxPrice} /></label>
              <label className="atelier-checkbox"><input type="checkbox" name="inStock" defaultChecked={inStock} /> In stock only</label>
              <button className="atelier-button primary" type="submit">Apply filters</button>
              {priceError && <p className="atelier-price-error" role="alert">{priceError}</p>}
            </form>
          </details>
          <div className="atelier-edits" aria-label="Collection edits" role="group">
            {EDITS.map(([key, name]) => <button key={key} type="button" className="atelier-chip" aria-pressed={params.get(key) === 'true'} onClick={() => update({ [key]: params.get(key) === 'true' ? '' : 'true' })}>{name}</button>)}
          </div>
          {allFilters && <button className="atelier-reset" type="button" onClick={clearFilters}><X size={15} aria-hidden="true" /> Clear all</button>}
        </div>
        {(search || filtersCount > 0) && <p className="atelier-filter-description">{[search && `Search: “${search}”`, minPrice && `From ${inr(minPrice)}`, maxPrice && `Up to ${inr(maxPrice)}`, inStock && 'In stock only'].filter(Boolean).join(' · ')}</p>}

        <section className="atelier-results" aria-labelledby="atelier-results-title" aria-busy={status === 'loading'}>
          <div className="atelier-result-header">
            <h2 id="atelier-results-title" ref={resultsRef} tabIndex={-1}>Explore jewellery</h2>
            <p role="status" aria-live="polite">{status === 'loading' ? 'Loading jewellery…' : status === 'error' ? 'Catalogue unavailable' : products.length ? `Showing ${products.length} ${products.length === 1 ? 'piece' : 'pieces'}` : 'No pieces found'}</p>
          </div>

          {status === 'loading' && <div className="atelier-products" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <div className="atelier-skeleton" key={index} />)}</div>}
          {status === 'error' && <div className="atelier-state"><Gem aria-hidden="true" /><h3>{state.invalidCursor ? 'This page has changed.' : 'We couldn’t load the catalogue.'}</h3><p>{state.invalidCursor ? 'Start again from the first page with your filters still applied.' : 'Check your connection and try again.'}</p><button className="atelier-button primary" type="button" onClick={() => state.invalidCursor ? turnPage('', []) : setRetry(value => value + 1)}>{state.invalidCursor ? 'Back to first page' : 'Try again'}</button></div>}
          {status === 'ready' && (products.length ? <div className="atelier-products">{products.map(product => <ProductCard key={product._id} product={product} />)}</div> : <div className="atelier-state"><Gem aria-hidden="true" /><h3>No pieces match this view.</h3><p>{allFilters ? 'Try a different search or remove your filters.' : 'Explore the different categories for more ideas.'}</p>{allFilters && <button className="atelier-button primary" type="button" onClick={clearFilters}>Clear filters</button>}</div>)}

          {status === 'ready' && (cursor || nextCursor) && (
            <nav className="atelier-pager" aria-label="Catalogue pages">
              {cursor && <button type="button" className="atelier-button subtle" onClick={() => turnPage(history.at(-1) || '', history.slice(0, -1))}><ArrowLeft size={17} aria-hidden="true" /> {history.length ? 'Previous page' : 'Back to first page'}</button>}
              {nextCursor && <button type="button" className="atelier-button primary" onClick={() => turnPage(nextCursor, [...history, cursor])}>Next page <ArrowRight size={17} aria-hidden="true" /></button>}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
