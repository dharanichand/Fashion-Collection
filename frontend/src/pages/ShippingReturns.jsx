import React from 'react';
import PolicyPage from '../components/PolicyPage';
import { useStore, waLink } from '../context/StoreContext';

export default function ShippingReturns() {
  const { store, shipping, cod, portfolioDemo, razorpayEnabled } = useStore();
  const wa = waLink(store);
  if (portfolioDemo) return <PolicyPage title="Order help"><p>View your recorded orders or cancel them from My Orders before your account expires. Recorded orders do not create purchases or fulfilment.</p></PolicyPage>;
  return (
    <PolicyPage title="Shipping & Returns">
      <h3>Delivery</h3>
      <p>We accept orders only for serviceable delivery pincodes. Contact the store for delivery estimates. Courier and tracking details are shown on your order page once the store assigns them.</p>
      <p>Delivery charge is ₹{shipping.charge}. Orders of ₹{shipping.freeAbove} and above are delivered free.</p>

      <h3>Payment</h3>
      <p>{razorpayEnabled?'Online payments are available through Razorpay.':''} {cod.enabled ? `Cash on Delivery is available for eligible orders up to ₹${cod.maxAmount}${cod.fee ? ` (₹${cod.fee} COD fee)` : ''}.` : ''}</p>

      <h3>Returns &amp; exchange</h3>
      <p>If your jewellery arrives damaged, broken or different from what you ordered, tell us within <strong>{store.returnDays} days</strong> of delivery with a clear photo or an unboxing video{wa ? <> on <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></> : ''}. We will arrange a replacement or refund.</p>
      <p>For hygiene reasons, earrings and items that have been worn, altered or damaged after delivery cannot be returned. Slight colour differences between the photo and the product can happen because of screen lighting.</p>

      <h3>Cancellation &amp; refunds</h3>
      <p>You can cancel an order from <em>My Orders</em> while the order is placed or confirmed. Where applicable, online refunds are sent to the original payment method after confirmation by the payment provider. Actual processing time depends on your bank and payment provider.</p>

      <h3>Rolled gold guarantee</h3>
      <p>Our rolled gold jewellery carries the colour guarantee mentioned on each product page. Please follow the <a href="/care">care tips</a> to keep it shining for longer.</p>
    </PolicyPage>
  );
}
