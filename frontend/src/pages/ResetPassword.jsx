import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { friendly } from '../lib/errors.js';
import Logo from '../components/Logo.jsx';

// Reached from the recovery / invitation e-mail link. Supabase exchanges the link for a session, then we set a new password.
export default function ResetPassword() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => { if (event === 'PASSWORD_RECOVERY' || s) setReady(true); });
    const t = setTimeout(() => setReady((r) => r), 2500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try { await updatePassword(password); setDone(true); setTimeout(() => navigate('/'), 1200); }
    catch (err) { setError(friendly(err)); }
    finally { setBusy(false); }
  }

  return (
    <div className="center-screen" style={{ background: '#fff' }}>
      <div className="auth-card" style={{ textAlign: 'left' }}>
        <Logo className="" />
        <h2 style={{ margin: '32px 0 8px' }}>Choose a new password</h2>
        {done ? <div className="alert alert-success">Password updated. Redirecting…</div> : !ready ? (
          <div className="alert alert-info">This reset link is invalid or has expired. <Link to="/signin">Request a new one</Link>.</div>
        ) : (
          <form onSubmit={submit} noValidate style={{ marginTop: 24 }}>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="field"><label htmlFor="pw">New password</label><input id="pw" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <div className="field"><label htmlFor="pw2">Confirm password</label><input id="pw2" className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
