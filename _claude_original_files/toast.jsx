import React from 'react';
import { CheckCircle, XCircle, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

const Toast = () => {
  const { toasts } = useApp();
  const icons = { success: <CheckCircle size={16} color="#27AE60" />, error: <XCircle size={16} color="#E74C3C" />, info: <Info size={16} color="var(--gold)" /> };

  if (!toasts.length) return null;

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          {icons[t.type]}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
};

export default Toast;