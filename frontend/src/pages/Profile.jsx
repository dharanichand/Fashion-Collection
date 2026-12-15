import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../api';
import { useApp } from '../context/AppContext';

export default function Profile() {
  const { user, login, showToast } = useApp();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', street: user?.address?.street || '', city: user?.address?.city || '', state: user?.address?.state || '', pincode: user?.address?.pincode || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  if (!user) return <main className="section" style={{ paddingTop: '8rem' }}><div className="container"><h1 className="display-sm">Please login</h1><Link to="/auth" state={{ from: '/profile' }} className="btn btn-primary">Login</Link></div></main>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await authAPI.updateProfile({
        name: form.name, phone: form.phone,
        address: { street: form.street, city: form.city, state: form.state, pincode: form.pincode },
      });
      login({ token: localStorage.getItem('fc_token'), user: data.user });
      showToast('Profile saved', 'success');
    } catch (err) { showToast(err.response?.data?.message || 'Could not save', 'error'); }
    finally { setSaving(false); }
  };

  const changePw = async (e) => {
    e.preventDefault();
    try {
      await authAPI.changePassword(pw);
      setPw({ currentPassword: '', newPassword: '' });
      showToast('Password updated', 'success');
    } catch (err) { showToast(err.response?.data?.message || 'Could not update password', 'error'); }
  };

  return (
    <main className="section" style={{ paddingTop: '8rem', minHeight: '70vh' }}>
      <div className="container" style={{ maxWidth: 640 }}>
        <span className="label">Account</span>
        <h1 className="display-md" style={{ margin: '1rem 0 2rem' }}>My Profile</h1>
        <form className="card" onSubmit={save} style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
          <div className="form-group"><label>Email</label><input value={user.email} disabled /></div>
          <div className="form-group"><label>Name</label><input required value={form.name} onChange={set('name')} /></div>
          <div className="form-group"><label>Mobile</label><input value={form.phone} onChange={set('phone')} inputMode="numeric" /></div>
          <div className="form-group"><label>Address</label><input value={form.street} onChange={set('street')} /></div>
          <div className="form-group"><label>City</label><input value={form.city} onChange={set('city')} /></div>
          <div className="form-group"><label>State</label><input value={form.state} onChange={set('state')} /></div>
          <div className="form-group"><label>Pincode</label><input value={form.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={6} /></div>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        </form>
        <form className="card" onSubmit={changePw} style={{ padding: '1.5rem' }}>
          <h2 style={{ color: 'var(--off-white)', fontSize: '1.1rem', marginBottom: '1rem' }}>{user.authProvider === 'google' ? 'Set a password' : 'Change password'}</h2>
          {user.authProvider !== 'google' && <div className="form-group"><label>Current password</label><input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></div>}
          <div className="form-group"><label>New password (8+ characters)</label><input type="password" minLength={8} required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></div>
          <button className="btn btn-outline">Update password</button>
        </form>
      </div>
    </main>
  );
}
