import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useStore } from '../context/StoreContext';
import { Eye, EyeOff, Mail, Lock, User, Phone } from 'lucide-react';
import { authAPI } from '../api';
import { useApp } from '../context/AppContext';
const logoImg = '/fashion-logo-transparent.png';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', handle: '', confirmation: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, showToast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { googleClientId, portfolioDemo, loaded, configError } = useStore();
  const googleConfigured = Boolean(googleClientId || (import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id_here'));

  const update = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError(''); };

  const finishLogin = (data, messagePrefix = '') => {
    login(data);
    showToast(`${messagePrefix}Welcome${mode === 'login' ? ' back' : ''}, ${data.user.name}!`, 'success');
    navigate(data.user.role === 'admin' && !location.state?.from ? '/admin' : (location.state?.from || '/'));
  };

  const startDemo = async () => {
    setLoading(true); setError('');
    try { const { data } = await authAPI.demo(); login(data); showToast('Guest shopping session started', 'success'); navigate(location.state?.from || '/shop', { replace: true }); }
    catch(err) { setError(err.response?.data?.message || 'Could not start your guest session. Please try again.'); }
    finally { setLoading(false); }
  };
  const handleGoogleSuccess = async (credentialResponse) => {
    setGoogleLoading(true);
    setError('');
    try {
      const res = await authAPI.google(credentialResponse.credential);
      finishLogin(res.data, 'Google login successful. ');
    } catch (err) {
      setError(err.response?.data?.message || 'Google login failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (portfolioDemo) {
        if (mode === 'register' && form.password !== form.confirmation) {
          setError('Passwords do not match.'); return;
        }
        const { data } = mode === 'register'
          ? await authAPI.registerShopper(form.password)
          : await authAPI.loginShopper(form.handle, form.password);
        login(data);
        showToast(mode === 'register' ? 'Your account is ready. Save your shopper ID.' : 'Welcome back!', 'success');
        navigate(mode === 'register' ? '/profile' : (location.state?.from || '/shop'), {
          replace:true, state:mode === 'register' ? { continueTo:location.state?.from || '/shop', created:true } : undefined
        });
      } else {
        const res = mode === 'login'
          ? await authAPI.login({ email: form.email, password: form.password })
          : await authAPI.register({ name:form.name,email:form.email,password:form.password,phone:form.phone });
        finishLogin(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (!loaded || configError) return (
    <main className="section" style={{ minHeight:'80vh', paddingTop:'9rem' }}>
      <div className="container">
        <section className="card portfolio-panel">
          <span className="label">Fashion Collections Atelier</span>
          <h1 className="display-sm">{!loaded ? 'Preparing your session' : 'Store unavailable'}</h1>
          {configError && <button className="btn btn-outline" onClick={()=>window.location.reload()}>Try again</button>}
          <Link className="btn btn-ghost" to="/shop">Continue browsing</Link>
        </section>
      </div>
    </main>
  );

  if (portfolioDemo) return (
    <main className="section shopper-auth">
      <div className="container">
        <section className="card portfolio-panel shopper-auth-card">
          <span className="label">Fashion Collections Atelier</span>
          <div className="shopper-auth-tabs" aria-label="Account options">
            {['login','register'].map(m => <button type="button" key={m} aria-pressed={mode === m}
              disabled={loading} onClick={()=>{setMode(m);setError('');setForm(f=>({...f,password:'',confirmation:''}));}}>
              {m === 'login' ? 'Sign in' : 'Create account'}
            </button>)}
          </div>
          <h1 className="display-sm">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p>{mode === 'login' ? 'Sign in with your assigned shopper ID and password.' :
            'Choose a new password. We’ll issue your unique shopper ID. Your account and orders will remain available for seven days.'}</p>
          {error && <p role="alert" className="shopper-auth-error">{error}</p>}
          <form onSubmit={handleSubmit} className="shopper-auth-form">
            {mode === 'login' && <div className="input-group">
              <label htmlFor="shopper-id" className="input-label">Shopper ID</label>
              <div className="input-icon">
                <User size={15} className="icon" aria-hidden="true" />
                <input id="shopper-id" className="input" type="text" autoComplete="username" autoCapitalize="none"
                  placeholder="shopper-…" value={form.handle} onChange={e=>update('handle',e.target.value)} required maxLength={30} />
              </div>
            </div>}
            <div className="input-group">
              <label htmlFor="shopper-password" className="input-label">Password</label>
              <div className="input-icon">
                <Lock size={15} className="icon" aria-hidden="true" />
                <input id="shopper-password" className="input" type={showPass ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={form.password} onChange={e=>update('password',e.target.value)} placeholder="At least 12 characters" minLength={12} maxLength={72} required style={{paddingRight:'3rem'}} />
                <button type="button" className="shopper-password-toggle" aria-label={showPass?'Hide password':'Show password'} onClick={()=>setShowPass(x=>!x)}>
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {mode === 'register' && <div className="input-group">
              <label htmlFor="shopper-confirmation" className="input-label">Confirm password</label>
              <input id="shopper-confirmation" className="input" type="password" autoComplete="new-password"
                required minLength={12} maxLength={72} value={form.confirmation} onChange={e=>update('confirmation',e.target.value)} />
            </div>}
            <p className="shopper-auth-note">No email, phone number or personal details needed. Please use a fresh password{mode === 'register' ? ' and save your assigned ID; there is no email-based recovery' : ''}.</p>
            <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          </form>
          <div className="shopper-auth-guest">
            <h2>Prefer to browse as a guest?</h2>
            <p>Continue without an account. Guest sessions and their orders expire after two hours.</p>
            <button type="button" className="btn btn-outline" onClick={startDemo} disabled={loading}>Continue as guest</button>
          </div>
          <p className="shopper-auth-note">Checkout is simulated; no payments or shipments take place. <Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link></p>
          <Link className="btn btn-ghost" to="/shop">Continue browsing</Link>
        </section>
      </div>
    </main>
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6rem 1rem 2rem' }}>
      <div style={{ width: '100%', maxWidth: '460px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <Link to="/" style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
            <img src={logoImg} alt="Fashion Collections" style={{ height: '84px', width: 'auto', objectFit: 'contain' }} />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', color: 'var(--gold)' }}>Fashion Collections</div>
              <div style={{ fontSize: '0.65rem', letterSpacing: '0.15em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Jewelry & More</div>
            </div>
          </Link>
        </div>

        {/* Card */}
        <div style={{ background: 'var(--black-3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '2.5rem' }}>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: '0', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden', marginBottom: '2rem' }}>
            {[[ 'login', 'Sign In' ], [ 'register', 'Create Account' ]].map(([m, label]) => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(''); }}
                style={{
                  flex: 1, padding: '0.7rem', border: 'none', cursor: 'pointer',
                  background: mode === m ? 'var(--gold)' : 'transparent',
                  color: mode === m ? 'var(--black)' : 'var(--text-muted)',
                  fontSize: '0.82rem', letterSpacing: '0.08em', textTransform: 'uppercase',
                  fontWeight: mode === m ? 600 : 400, transition: 'all 0.2s',
                  fontFamily: 'var(--font-body)'
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', marginBottom: '0.5rem', textAlign: 'center' }}>
            {mode === 'login' ? 'Welcome Back' : 'Join Us'}
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', marginBottom: '2rem' }}>
            {mode === 'login' ? 'Sign in to your account' : 'Create your account to start shopping'}
          </p>

          {error && (
            <div style={{ padding: '0.85rem 1rem', background: 'rgba(231,76,60,0.1)', border: '1px solid rgba(231,76,60,0.3)', borderRadius: 'var(--radius)', marginBottom: '1.5rem', color: '#E74C3C', fontSize: '0.85rem' }}>
              {error}
            </div>
          )}

          <div style={{ marginBottom: '1.4rem' }}>
            {googleConfigured ? (
              <GoogleLogin
                width="100%"
                size="large"
                text={mode === 'login' ? 'signin_with' : 'signup_with'}
                shape="rectangular"
                theme="outline"
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google login failed')}
                useOneTap={false}
              />
            ) : null}
            {googleLoading && <p style={{ marginTop: '0.75rem', color: 'var(--text-muted)', fontSize: '0.82rem', textAlign: 'center' }}>Checking Google account...</p>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.4rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            or use email
            <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {mode === 'register' && (
              <>
                <div className="input-group">
                  <label className="input-label">Full Name</label>
                  <div className="input-icon">
                    <User size={15} className="icon" />
                    <input
                      className="input"
                      type="text"
                      placeholder="Priya Sharma"
                      value={form.name}
                      onChange={e => update('name', e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="input-group">
                  <label className="input-label">Phone (optional)</label>
                  <div className="input-icon">
                    <Phone size={15} className="icon" />
                    <input
                      className="input"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={e => update('phone', e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="input-group">
              <label className="input-label">Email Address</label>
              <div className="input-icon">
                <Mail size={15} className="icon" />
                <input
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={e => update('email', e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Password</label>
              <div className="input-icon" style={{ position: 'relative' }}>
                <Lock size={15} className="icon" />
                <input
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => update('password', e.target.value)}
                  required
                  style={{ paddingRight: '3rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '0.5rem', padding: '1rem' }}
              disabled={loading || googleLoading}
            >
              {loading ? 'Please wait...' : (mode === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>

          {mode === 'login' && (
            <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Don't have an account?{' '}
              <button onClick={() => setMode('register')} style={{ color: 'var(--gold)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
                Create one
              </button>
            </p>
          )}

          {mode === 'register' && (
            <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              By creating an account, you agree to our{' '}
              <Link to="/terms" style={{ color: 'var(--gold)' }}>Terms</Link> and{' '}
              <Link to="/privacy" style={{ color: 'var(--gold)' }}>Privacy Policy</Link>
            </p>
          )}
        </div>

        <p style={{ textAlign: 'center', marginTop: '2rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <Link to="/" style={{ color: 'var(--gold)' }}>← Back to Home</Link>
        </p>
      </div>
    </div>
  );
}
