import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore, waLink } from '../context/StoreContext';

export default function WhatsAppButton() {
  const { store } = useStore();
  const href = waLink(store, `Hi ${store.name}, I have a question about your jewellery.`);
  if (!href) return null;
  return (
    <a className="wa-float" href={href} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
      <MessageCircle size={26} />
    </a>
  );
}
