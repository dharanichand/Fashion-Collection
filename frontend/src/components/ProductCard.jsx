import React from 'react';
import { Heart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { inr, useStore } from '../context/StoreContext';

const fallback = '/atelier-art.svg';

const Stars = ({ rating, count }) => (
  <div className="stars" role="img" aria-label={`${Number(rating || 0).toFixed(1)} out of 5${count ? ` from ${count} ${count === 1 ? 'review' : 'reviews'}` : ''}`}>
    {[1, 2, 3, 4, 5].map(i => (
      <Star key={i} size={12} aria-hidden="true" fill={i <= Math.round(rating) ? 'currentColor' : 'none'} />
    ))}
    {Boolean(count) && <span className="rating-count" aria-hidden="true">({count})</span>}
  </div>
);

const ProductCard = ({ product }) => {
  const { addToCart, toggleWishlist, isWishlisted } = useApp();
  const { portfolioDemo } = useStore();
  const wished = isWishlisted(product._id);
  const soldOut = product.stock <= 0;
  const discounted = Number(product.originalPrice) > Number(product.price);
  const discount = discounted ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  const details = `/product/${product._id}`;
  const badge = soldOut ? 'Sold out' : product.newArrival ? 'New arrival' : discount >= 20 ? `${discount}% off` : product.bestseller ? (portfolioDemo ? 'Featured' : 'Bestseller') : null;

  return (
    <article className="product-card card atelier-card">
      <div className="img-wrap atelier-card-image">
        <Link to={details} tabIndex={-1} aria-hidden="true">
          <img src={product.images?.[0]?.url || fallback} alt="" width="500" height="560" loading="lazy" decoding="async" onError={event => { if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback; }} />
        </Link>
        {badge && <span className={`atelier-card-badge${soldOut ? ' sold-out' : ''}`}>{badge}</span>}
        <button type="button" className="atelier-card-wishlist" onClick={() => toggleWishlist(product)} aria-label={`Wishlist: ${product.name}`} aria-pressed={wished} title={wished ? 'Remove from wishlist' : 'Save to wishlist'}>
          <Heart size={18} fill={wished ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>
      <div className="card-body atelier-card-body">
        {product.ratings?.count > 0 && <Stars rating={product.ratings.average} count={product.ratings.count} />}
        <Link className="product-name atelier-card-name" to={details}>{product.name}</Link>
        {product.material && <div className="product-material atelier-card-material">{portfolioDemo ? product.material.replace(/ \(sample\)$/i,' style') : product.material}</div>}
        <div className="atelier-card-bottom">
          <div className="product-price atelier-card-price">
            <span className="price-current">{inr(product.price)}</span>
            {discounted && <s className="price-original">{inr(product.originalPrice)}</s>}
          </div>
          {!soldOut && <button type="button" className="atelier-card-add" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to cart`}>Add to cart</button>}
        </div>
      </div>
    </article>
  );
};

export { Stars };
export default ProductCard;
