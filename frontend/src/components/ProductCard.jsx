import React from 'react';
import { Heart, Eye, ShoppingBag, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const Stars = ({ rating, count }) => {
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          size={11}
          fill={i <= Math.round(rating) ? 'var(--gold)' : 'none'}
          color={i <= Math.round(rating) ? 'var(--gold)' : 'var(--charcoal)'}
        />
      ))}
      {count && <span className="rating-count">({count})</span>}
    </div>
  );
};

const ProductCard = ({ product }) => {
  const { addToCart, toggleWishlist, isWishlisted } = useApp();
  const navigate = useNavigate();
  const wished = isWishlisted(product._id);

  const discount = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <div className="product-card card" onClick={() => navigate(`/product/${product._id}`)}>
      <div className="img-wrap">
        <img
          src={product.images?.[0]?.url || 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?w=400'}
          alt={product.name}
          loading="lazy"
        />
        {product.stock === 0 && <span className="badge" style={{ background: '#444', color: '#fff' }}>Sold out</span>}
        {product.stock > 0 && product.newArrival && <span className="badge badge-new">New</span>}
        {discount >= 20 && !product.newArrival && <span className="badge badge-sale">-{discount}%</span>}
        {product.bestseller && !product.newArrival && !discount && <span className="badge badge-hot">Bestseller</span>}

        <div className="card-actions">
          <button
            className="card-action-btn"
            onClick={e => { e.stopPropagation(); if (product.stock === 0) return navigate(`/product/${product._id}`); addToCart(product); }}
            title="Add to cart"
          >
            <ShoppingBag size={14} />
          </button>
          <button
            className="card-action-btn"
            onClick={e => { e.stopPropagation(); navigate(`/product/${product._id}`); }}
            title="Quick view"
          >
            <Eye size={14} />
          </button>
          <button
            className={`card-action-btn wishlist-heart ${wished ? 'active' : ''}`}
            onClick={e => { e.stopPropagation(); toggleWishlist(product); }}
            title={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart size={15} fill={wished ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="card-body">
        {product.ratings?.count > 0 && (
          <Stars rating={product.ratings.average} count={product.ratings.count} />
        )}
        <div className="product-name">{product.name}</div>
        {product.material && <div className="product-material">{product.material}</div>}
        <div className="product-price">
          <span className="price-current">₹{product.price.toLocaleString('en-IN')}</span>
          {product.originalPrice && (
            <span className="price-original">₹{product.originalPrice.toLocaleString('en-IN')}</span>
          )}
        </div>
      </div>
    </div>
  );
};

export { Stars };
export default ProductCard;
