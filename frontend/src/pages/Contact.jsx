import React from 'react';
import { Phone, Mail, MapPin, MessageCircle, Instagram } from 'lucide-react';
import PolicyPage from '../components/PolicyPage';
import { useStore, waLink } from '../context/StoreContext';

export default function Contact() {
  const { store, portfolioDemo } = useStore();
  const wa = waLink(store, `Hi ${store.name}, I have a question.`);
  const items = [
    wa && { Icon: MessageCircle, label: 'WhatsApp', text: 'Chat with us', href: wa },
    store.phone && { Icon: Phone, label: 'Call', text: store.phone, href: `tel:${store.phone.replace(/\s/g, '')}` },
    store.email && { Icon: Mail, label: 'Email', text: store.email, href: `mailto:${store.email}` },
    store.instagram && { Icon: Instagram, label: 'Instagram', text: 'Follow our latest designs', href: store.instagram },
    store.address && { Icon: MapPin, label: 'Address', text: store.address },
  ].filter(Boolean);

  const contactItems = portfolioDemo ? [
    { Icon: Mail, label: 'Customer care email', text: 'Business email address to be added' },
    { Icon: Phone, label: 'Customer care phone', text: 'Business phone number to be added' },
    { Icon: MapPin, label: 'Our address', text: 'Business address to be added' },
  ] : items;
  return (
    <PolicyPage label="Get in touch" title="Contact Us">
      {portfolioDemo ? (
        <><p><strong>Fashion Collections Atelier</strong></p>
          <p>For questions about designs, sizing or jewellery care, our business contact details are listed below. These are placeholders; enquiries and retail services are not available yet.</p></>
      ) : <p>Questions about a design, size, colour or your order? Use the verified store contact details below.</p>}
      <div style={{ display: 'grid', gap: '1rem', marginTop: '1.5rem' }}>
        {contactItems.length === 0 && <p>Contact details will be added soon.</p>}
        {contactItems.map(({ Icon, label, text, href }) => {
          const inner = (<><Icon size={22} color="var(--gold)" /><span><strong style={{ display: 'block', color: 'var(--off-white)' }}>{label}</strong>{text}</span></>);
          const style = { display: 'flex', gap: '1rem', alignItems: 'center', padding: '1.1rem 1.3rem' };
          return href
            ? <a key={label} className="card" style={style} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{inner}</a>
            : <div key={label} className="card" style={style}>{inner}</div>;
        })}
      </div>
    </PolicyPage>
  );
}
