import React from 'react';
import PolicyPage from '../components/PolicyPage';
import { useStore } from '../context/StoreContext';

export default function Privacy() {
  const { store, portfolioDemo } = useStore();
  if (portfolioDemo) return <PolicyPage title="Portfolio privacy"><p>This public demonstration does not ask for a real email, name, phone number, delivery address, or payment details. A temporary synthetic account and its sample orders are stored in a dedicated MongoDB database and expire after two hours. Cart and wishlist are stored in browser storage, scoped to the temporary account. The session uses a short-lived HttpOnly cookie. The hosting provider may process ordinary network request metadata. Do not submit personal data to the demo.</p></PolicyPage>;
  return (
    <PolicyPage title="Privacy Policy">
      <p>{store.name} respects your privacy. This is how we handle your information.</p>
      <h3>What we collect</h3>
      <p>Your name, email, phone number and delivery address when you create an account or place an order, and your order history. If you sign in with Google we receive your name, email and profile picture.</p>
      <h3>How we use it</h3>
      <p>Only to process and deliver your orders, send order updates, provide support and prevent fraud. We do not sell your data.</p>
      <h3>Payments</h3>
      <p>Online payments are processed by Razorpay. We never see or store your card, UPI or bank details.</p>
      <h3>Sharing</h3>
      <p>Your name, address and phone number are shared only with the courier partner delivering your order and with payment providers.</p>
      <h3>Your choices</h3>
      <p>You can ask us to correct or delete your account and data at any time{store.email ? <> by writing to <a href={`mailto:${store.email}`}>{store.email}</a></> : ' by contacting us'}.</p>
    </PolicyPage>
  );
}
