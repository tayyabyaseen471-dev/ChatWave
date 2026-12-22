import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { friendly } from '../lib/errors.js';
import Logo from '../components/Logo.jsx';

const PROVIDERS = (import.meta.env.VITE_OAUTH_PROVIDERS ?? 'google,github').split(',').map((s) => s.trim()).filter(Boolean);
const LABEL = { google: 'Google', github: 'GitHub' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignIn() {
  const auth = useAuth();
  const [mode, setMode] = useState('signin'); // signin | register | forgot
  const [form, setForm] = useState({ name: '', email: '', password: '', remember: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unverified, setUnverified] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const switchMode = (m) => { setMode(m); setError(''); setNotice(''); setUnverified(false); };

  async function submit(e) {
    e.preventDefault();
    setError(''); setNotice(''); setUnverified(false);
    const email = form.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return setError('Enter a valid e-mail address.');
    if (mode !== 'forgot' && form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (mode === 'register' && !form.name.trim()) return setError('Enter your name.');
    setBusy(true);
    try {
      if (mode === 'signin') {
        await auth.signIn(email, form.password, form.remember);
      } else if (mode === 'register') {
        const { needsVerification } = await auth.signUp(email, form.password, form.name.trim());
        if (needsVerification) { setNotice(`We sent a verification link to ${email}. Open it, then sign in.`); setMode('signin'); setUnverified(true); }
      } else {
        await auth.requestPasswordReset(email);
        setNotice('If an account exists for that address, a reset link is on its way.');
      }
    } catch (err) {
      if (err.code === 'already_registered') setError('An account with this e-mail already exists. Try signing in.');
      else { setError(friendly(err)); if (/not confirmed/i.test(err.message)) setUnverified(true); }
    } finally { setBusy(false); }
  }

  async function resend() {
    try { await auth.resendVerification(form.email.trim().toLowerCase()); setNotice('Verification e-mail sent again.'); setError(''); }
    catch (err) { setError(friendly(err)); }
  }

  async function oauth(provider) {
    setError('');
    try { await auth.signInWithProvider(provider); } catch (err) { setError(friendly(err)); }
  }

  const title = mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back';
  const sub = mode === 'register' ? 'Start a workspace for your team in minutes.' : mode === 'forgot' ? 'Enter your e-mail and we will send you a reset link.' : 'Sign in to continue to your workspace.';

  return (
    <div className="auth">
      <aside className="auth-hero">
        <Logo />
        <h1>Work moves faster when conversations flow together.</h1>
        <p>A focused space for teams to connect, share updates, and get work done.</p>
        <div className="auth-quote">“Everything our team needs, in one calm workspace.”</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Logo className="mobile-logo" />
          <h2>{title}</h2>
          <p className="sub">{sub}</p>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && <div className="alert alert-success" role="status">{notice}</div>}
          {unverified && <p style={{ marginBottom: 16 }}><button type="button" className="btn-link" onClick={resend}>Resend verification e-mail</button></p>}

          <form onSubmit={submit} noValidate>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input id="name" className="input" autoComplete="name" value={form.name} onChange={set('name')} placeholder="Ali Hassan" maxLength={80} />
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@company.com" />
            </div>
            {mode !== 'forgot' && (
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" className="input" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} />
              </div>
            )}
            {mode === 'signin' && (
              <div className="auth-row">
                <label><input type="checkbox" checked={form.remember} onChange={set('remember')} /> Remember me</label>
                <button type="button" className="btn-link" style={{ fontSize: 12 }} onClick={() => switchMode('forgot')}>Forgot password?</button>
              </div>
            )}
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
            </button>
          </form>

          {mode === 'signin' && PROVIDERS.length > 0 && (
            <>
              <div className="divider">or continue with</div>
              <div className="oauth">
                {PROVIDERS.map((p) => <button key={p} type="button" className="btn" onClick={() => oauth(p)}>{LABEL[p] ?? p}</button>)}
              </div>
            </>
          )}

          <p className="auth-switch">
            {mode === 'signin' && <>New to ChatWave? <button type="button" className="btn-link" onClick={() => switchMode('register')}>Create an account</button></>}
            {mode === 'register' && <>Already have an account? <button type="button" className="btn-link" onClick={() => switchMode('signin')}>Sign in</button></>}
            {mode === 'forgot' && <button type="button" className="btn-link" onClick={() => switchMode('signin')}>Back to sign in</button>}
          </p>
        </div>
      </main>
    </div>
  );
}
