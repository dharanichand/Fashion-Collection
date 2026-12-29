import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useApp } from '../context/AppContext';

export default function Wishlist() {
  const { wishlist, clearWishlist, removeFromWishlist, addToCart } = useApp();
  const navigate = useNavigate();
  const { portfolioDemo } = useStore();

  return (
    <div className="wishlist-page">
      <div className="container wishlist-container">
        <div className="section-header wishlist-header">
          <span className="label">Saved Pieces</span>
          <h1 className="display-md">Your Wishlist</h1>
          <p>Products saved with the heart icon appear here. You can remove items anytime or move them straight to your cart.</p>
        </div>

        {wishlist.length === 0 ? (
          <div className="empty-products-panel wishlist-empty">
            <Heart size={42} color="var(--gold)" style={{ margin: '0 auto 1rem' }} />
            <h2 className="display-sm">No wishlist items yet</h2>
            <p>Tap the heart on any product. The heart will fill with color and the item will be saved here for later.</p>
            <Link to="/shop" className="btn btn-primary">
              <ShoppingBag size={16} /> Browse Products
            </Link>
          </div>
        ) : (
          <>
            <div className="wishlist-toolbar">
              <p>{wishlist.length} saved item{wishlist.length > 1 ? 's' : ''}</p>
              <button className="btn btn-outline" onClick={clearWishlist}>
                <Trash2 size={15} /> Clear Wishlist
              </button>
            </div>

            <div className="wishlist-grid">
              {wishlist.map(product => (
                <article className="wishlist-item" key={product._id}>
                  <button
                    className="wishlist-remove-btn"
                    onClick={() => removeFromWishlist(product._id)}
                    aria-label={`Remove ${product.name} from wishlist`}
                    title="Remove from wishlist"
                  >
                    <X size={16} />
                  </button>

                  <button className="wishlist-img-btn" onClick={() => navigate(`/product/${product._id}`)}>
                    <img
                      src={product.images?.[0]?.url || '/atelier-art.svg'}
                      alt={product.name}
                      loading="lazy"
                    />
                  </button>

                  <div className="wishlist-info">
                    <button className="wishlist-title" onClick={() => navigate(`/product/${product._id}`)}>
                      {product.name}
                    </button>
                    {product.material && <div className="product-material">{portfolioDemo ? product.material.replace(/ \(sample\)$/i,' style') : product.material}</div>}
                    <div className="product-price wishlist-price">
                      <span className="price-current">₹{product.price.toLocaleString('en-IN')}</span>
                      {product.originalPrice && <span className="price-original">₹{product.originalPrice.toLocaleString('en-IN')}</span>}
                    </div>
                    <div className="wishlist-actions-row">
                      <button className="btn btn-primary" onClick={() => addToCart(product)}>
                        <ShoppingBag size={15} /> Add to Cart
                      </button>
                      <button className="btn btn-outline" onClick={() => removeFromWishlist(product._id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
