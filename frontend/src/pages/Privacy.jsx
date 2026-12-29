import React from 'react';
import PolicyPage from '../components/PolicyPage';
import { useStore } from '../context/StoreContext';

export default function Privacy() {
  const { store, portfolioDemo } = useStore();
  if (portfolioDemo) return <PolicyPage title="Privacy Policy"><p>We do not ask for names, email addresses, phone numbers, delivery addresses or payment details. Registered shoppers receive a randomly assigned ID and choose a new password, stored as a salted hash. A random recovery code is displayed once and only its hash is kept. If Google sign-in is available and you choose it, Google verifies identity through OpenID Connect. We retain only a server-keyed, opaque identifier derived from the Google account subject; we do not request email/profile scopes or store your Google email, name, profile picture, or provider tokens. Registered accounts and orders expire after seven days; guest accounts and orders expire after two hours. The sign-in session lasts up to two hours. Cart and wishlist are stored in this browser, scoped to the account. The session uses a short-lived secure HttpOnly cookie. The hosting provider may process ordinary network request metadata. Do not submit personal data or reuse a password from another service.</p></PolicyPage>;
  return (
    <PolicyPage title="Privacy Policy">
      <p>{store.name} respects your privacy. This is how we handle your information.</p>
      <h3>What we collect</h3>
      <p>Your name, email, phone number and delivery address when you create an account or place an order, and your order history. If you sign in with Google we receive your name, email and profile picture.</p>
      <h3>How we use it</h3>
      <p>To verify email ownership, recover your account, process and deliver orders, provide support and prevent fraud. Passwords and account-code digests are stored as hashes; one-time codes expire. We do not sell your data.</p>
      <h3>Payments</h3>
      <p>Online payments are processed by Razorpay. We never see or store your card, UPI or bank details.</p>
      <h3>Sharing</h3>
      <p>Delivery information is shared with the carrier fulfilling your order. Payment providers process online payments. Our transactional email provider processes your email address and one-time account verification or password recovery message; hosting providers process ordinary service metadata.</p>
      <h3>Your choices</h3>
      <p>You can ask us to correct or delete your account and data at any time{store.email ? <> by writing to <a href={`mailto:${store.email}`}>{store.email}</a></> : ' by contacting us'}.</p>
    </PolicyPage>
  );
}
