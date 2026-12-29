import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, MapPin, Package, ShieldCheck, UserRound } from 'lucide-react';
import { authAPI } from '../api';
import { useStore } from '../context/StoreContext';
import { useApp } from '../context/AppContext';

export default function Profile() {
  const { user, login, showToast, recoveryNotice, clearRecoveryNotice } = useApp();
  const [reissuedCode,setReissuedCode]=useState(null);
  const [recoveryPassword,setRecoveryPassword]=useState('');
  const [recoveryBusy,setRecoveryBusy]=useState(false);
  const [recoveryError,setRecoveryError]=useState('');
  const shownRecovery=reissuedCode||recoveryNotice;
  const reissue=async e=>{e.preventDefault();setRecoveryBusy(true);setRecoveryError('');try{const {data}=await authAPI.newRecoveryCode(recoveryPassword);clearRecoveryNotice();setReissuedCode(data.recoveryCode);setRecoveryPassword('')}catch(err){setRecoveryError(err.response?.data?.message||'Could not generate a recovery code.')}finally{setRecoveryBusy(false)}};
  const location=useLocation();
  const { portfolioDemo, loaded, configError } = useStore();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', street: user?.address?.street || '', city: user?.address?.city || '', state: user?.address?.state || '', pincode: user?.address?.pincode || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return <main className="section profile-page"><div className="container profile-container"><h1 className="display-sm">Please sign in</h1><Link to="/auth" state={{ from: '/profile' }} className="btn btn-primary">Sign in</Link></div></main>;

  if (!loaded || configError) return <main className="section profile-page"><div className="container">Account settings unavailable. Try again later.</div></main>;
  if (portfolioDemo) return <main className="section profile-page"><div className="container"><section className="card portfolio-panel">
    <span className="label">Account</span>
    <h1 className="display-md">{user.shopperHandle ? 'My account' : 'Guest shopper'}</h1>
    {user.shopperHandle ? <>
      <p>{user.authProvider==='google'?'This account uses Google sign-in. Recover access through Google if you lose access to that account.':location.state?.created ? 'Your new account is ready. Save this shopper ID and recovery code to sign in again.' : 'Use your shopper ID to sign in again.'}</p>
      <div className="portfolio-sample"><label className="input-label" htmlFor="profile-shopper-id">Your shopper ID</label>
        <input id="profile-shopper-id" className="input" value={user.shopperHandle} readOnly onFocus={e=>e.target.select()} />
        <button type="button" className="btn btn-outline" onClick={async()=>{try {await navigator.clipboard.writeText(user.shopperHandle);showToast('Shopper ID copied','success')} catch {showToast('Select and copy the ID manually','info')}}}>Copy shopper ID</button>
      </div>
      <p>Account and orders expire {new Date(user.expiresAt).toLocaleString('en-IN')}. Sign in again after a session expires.</p>
      {user.authProvider==='local' && <div className="portfolio-sample">
        <h2>Password recovery</h2>
        {shownRecovery ? <>
          <p>Save your recovery code securely now. It is shown only once and can reset your password. Keep it separate from your password.</p>
          <label className="input-label" htmlFor="profile-recovery-code">Recovery code</label>
          <input id="profile-recovery-code" className="input" value={shownRecovery} readOnly onFocus={e=>e.target.select()} />
          <button type="button" className="btn btn-outline" onClick={async()=>{try{await navigator.clipboard.writeText(shownRecovery);showToast('Recovery code copied','success')}catch{showToast('Select and copy the code','info')}}}>Copy code</button>
          <button type="button" className="btn btn-ghost" onClick={()=>{setReissuedCode(null);clearRecoveryNotice()}}>I have saved it</button>
        </> : <form className="shopper-auth-form" onSubmit={reissue}>
          <p>Set or replace a recovery code using your current password. Any previous code will stop working.</p>
          <label className="input-label" htmlFor="profile-recovery-password">Current password</label>
          <input id="profile-recovery-password" type="password" className="input" autoComplete="current-password" required minLength={12} maxLength={72} value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)}/>
          {recoveryError && <p role="alert">{recoveryError}</p>}
          <button className="btn btn-outline" disabled={recoveryBusy}>{recoveryBusy?'Generating…':'Generate new recovery code'}</button>
        </form>}
      </div>}
    </> : <p>Your guest account and orders expire after two hours. No personal contact information has been collected.</p>}
    {!user.shopperHandle && <Link className="btn btn-outline" to="/auth">Sign in or create account</Link>}
    <Link className="btn btn-primary" to="/orders">View orders</Link>
    <Link className="btn btn-outline" to={location.state?.continueTo === '/checkout' ? '/checkout' : '/shop'}>{location.state?.continueTo === '/checkout' ? 'Continue to checkout' : 'Continue shopping'}</Link>
  </section></div></main>;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await authAPI.updateProfile({ name: form.name, phone: form.phone, address: { street: form.street, city: form.city, state: form.state, pincode: form.pincode } });
      login({ token: localStorage.getItem('fc_token'), user: data.user });
      showToast('Account details saved', 'success');
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not save your details', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      await authAPI.changePassword(pw);
      setPw({ currentPassword: '', newPassword: '' });
      showToast('Password updated', 'success');
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not update password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main className="section profile-page">
      <div className="container profile-container">
        <span className="label">Account</span>
        <h1 className="display-md profile-title">My account</h1>

        <section className="profile-shortcuts" aria-label="Account shortcuts">
          <Link to="/orders"><Package size={19} aria-hidden="true" /><span><strong>Orders</strong><small>Track and manage purchases</small></span></Link>
          <Link to="/wishlist"><Heart size={19} aria-hidden="true" /><span><strong>Wishlist</strong><small>Saved pieces for later</small></span></Link>
        </section>

        <form className="card profile-card" onSubmit={save}>
          <div className="profile-card-heading"><UserRound size={19} aria-hidden="true" /><div><h2>Personal details</h2><p>Keep your contact details ready for a faster checkout.</p></div></div>
          <div className="form-group"><label>Email</label><input value={user.email} disabled /></div>
          <div className="form-group"><label>Full name</label><input required autoComplete="name" value={form.name} onChange={set('name')} /></div>
          <div className="form-group"><label>Mobile number</label><input value={form.phone} onChange={set('phone')} inputMode="numeric" autoComplete="tel" maxLength={10} placeholder="10-digit mobile number" /></div>

          <div className="profile-card-heading profile-address-heading"><MapPin size={19} aria-hidden="true" /><div><h2>Default delivery address</h2><p>This is prefilled at checkout. You can still edit the delivery address for any order.</p></div></div>
          <div className="form-group"><label>Address</label><input value={form.street} onChange={set('street')} autoComplete="street-address" placeholder="House number, street, area" /></div>
          <div className="profile-form-row">
            <div className="form-group"><label>City</label><input value={form.city} onChange={set('city')} autoComplete="address-level2" /></div>
            <div className="form-group"><label>State</label><input value={form.state} onChange={set('state')} autoComplete="address-level1" /></div>
          </div>
          <div className="form-group"><label>Pincode</label><input value={form.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={6} autoComplete="postal-code" /></div>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save details'}</button>
        </form>

        <form className="card profile-card" onSubmit={changePassword}>
          <div className="profile-card-heading"><ShieldCheck size={19} aria-hidden="true" /><div><h2>{user.authProvider === 'google' ? 'Set a password' : 'Change password'}</h2><p>{user.authProvider === 'google' ? 'Add a password to sign in without Google.' : 'Use a unique password with at least 8 characters.'}</p></div></div>
          {user.authProvider !== 'google' && <div className="form-group"><label>Current password</label><input type="password" required value={pw.currentPassword} onChange={(event) => setPw({ ...pw, currentPassword: event.target.value })} autoComplete="current-password" /></div>}
          <div className="form-group"><label>New password</label><input type="password" minLength={8} required value={pw.newPassword} onChange={(event) => setPw({ ...pw, newPassword: event.target.value })} autoComplete="new-password" /></div>
          <button className="btn btn-outline" disabled={savingPassword}>{savingPassword ? 'Updating…' : 'Update password'}</button>
        </form>
      </div>
    </main>
  );
}
