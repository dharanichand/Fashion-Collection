import React from 'react';
import PolicyPage from '../components/PolicyPage';
import { useStore, waLink } from '../context/StoreContext';

export default function ShippingReturns() {
  const { store, shipping, cod, portfolioDemo } = useStore();
  const wa = waLink(store);
  if (portfolioDemo) return <PolicyPage title="Sample shipping & returns"><p>Shipping costs and Cash on Delivery are simulated for the purpose of demonstrating cart calculations and order history. Nothing will be shipped, no money is charged, and no refund or physical return is required. You can cancel a sample order from My sample orders before it expires.</p></PolicyPage>;
  return (
    <PolicyPage title="Shipping & Returns">
      <h3>Delivery</h3>
      <p>We dispatch orders within 1–3 working days and deliver across India, usually in 3–7 working days depending on your location. You will get the courier name and tracking number on your order page and on WhatsApp once your parcel is shipped.</p>
      <p>Delivery charge is ₹{shipping.charge}. Orders of ₹{shipping.freeAbove} and above are delivered free.</p>

      <h3>Payment</h3>
      <p>You can pay online (UPI, cards, net banking) through Razorpay{cod.enabled ? `, or choose Cash on Delivery for orders up to ₹${cod.maxAmount}${cod.fee ? ` (₹${cod.fee} COD fee)` : ''}` : ''}.</p>

      <h3>Returns &amp; exchange</h3>
      <p>If your jewellery arrives damaged, broken or different from what you ordered, tell us within <strong>{store.returnDays} days</strong> of delivery with a clear photo or an unboxing video{wa ? <> on <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></> : ''}. We will arrange a replacement or refund.</p>
      <p>For hygiene reasons, earrings and items that have been worn, altered or damaged after delivery cannot be returned. Slight colour differences between the photo and the product can happen because of screen lighting.</p>

      <h3>Cancellation &amp; refunds</h3>
      <p>You can cancel an order from <em>My Orders</em> while the order is placed or confirmed. Online payments are refunded to the original payment method, usually within 5–7 working days.</p>

      <h3>Rolled gold guarantee</h3>
      <p>Our rolled gold jewellery carries the colour guarantee mentioned on each product page. Please follow the <a href="/care">care tips</a> to keep it shining for longer.</p>
    </PolicyPage>
  );
}
