import React from 'react';
import PolicyPage from '../components/PolicyPage';
import { useStore } from '../context/StoreContext';

export default function Terms() {
  const { store, shipping } = useStore();
  return (
    <PolicyPage title="Terms & Conditions">
      <p>By ordering from {store.name}, you agree to the terms below.</p>
      <ul>
        <li>You must give correct name, phone number and delivery address. We are not responsible for failed deliveries caused by wrong details.</li>
        <li>Prices are in Indian Rupees and include applicable taxes. Prices, offers and stock can change without notice.</li>
        <li>Product photos are for reference; slight differences in colour and design can occur because of lighting and handmade finishing.</li>
        <li>An order is confirmed after successful online payment, or after the shop confirms a Cash on Delivery order. We may cancel an order (with a full refund) if an item is out of stock or the details cannot be verified.</li>
        <li>Delivery is ₹{shipping.charge}, free on orders of ₹{shipping.freeAbove} and above. See <a href="/shipping-returns">Shipping &amp; Returns</a> for delivery times, returns and refunds.</li>
        <li>All designs, photos and content on this website belong to {store.name} and may not be copied without permission.</li>
        <li>These terms are governed by the laws of India.</li>
      </ul>
    </PolicyPage>
  );
}
