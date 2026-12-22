import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { LAST_WS_KEY, useWorkspaces } from '../contexts/WorkspaceContext.jsx';
import { friendly } from '../lib/errors.js';
import { SLUG_RE, slugify } from '../lib/format.js';
import Logo from '../components/Logo.jsx';

const PREFIX = import.meta.env.VITE_WORKSPACE_URL_PREFIX ?? 'chatwave.com/';

// Screen 03 — Create workspace (FR-04, FR-06, FR-09).
export default function Onboarding() {
  const { signOut } = useAuth();
  const { memberships, invitations, refresh } = useWorkspaces();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onName = (v) => { setName(v); if (!slugTouched) setSlug(slugify(v)); };

  async function create(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Enter a workspace name.');
    if (!SLUG_RE.test(slug)) return setError('Workspace URL must be 3–40 characters: lowercase letters, numbers and hyphens.');
    setBusy(true);
    const { data, error: err } = await supabase.rpc('create_workspace', { p_name: name.trim(), p_slug: slug });
    setBusy(false);
    if (err) return setError(friendly(err));
    localStorage.setItem(LAST_WS_KEY, data);
    await refresh();
    navigate(`/w/${data}`);
  }

  async function accept(inv) {
    setError('');
    const { data, error: err } = await supabase.rpc('accept_invitation', { p_invitation: inv.id });
    if (err) return setError(friendly(err));
    localStorage.setItem(LAST_WS_KEY, data);
    await refresh();
    navigate(`/w/${data}`);
  }

  return (
    <div className="onboard">
      <div className="onboard-inner">
        <header className="top">
          <Logo />
          <span>
            {memberships.length > 0 && <Link to="/" style={{ marginRight: 18 }}>Back to workspace</Link>}
            <button className="btn-link" onClick={signOut}>Sign out</button>
          </span>
        </header>

        <h1>Let’s set up your workspace</h1>
        <p className="lead">Create a shared home for your team’s conversations.</p>

        {invitations.length > 0 && (
          <div className="invite-list" aria-label="Pending invitations">
            {invitations.map((inv) => (
              <div className="invite-card" key={inv.id}>
                <div><strong>{inv.workspace_name}</strong><span>{inv.invited_by_name} invited you as {inv.role}</span></div>
                <button className="btn btn-primary btn-sm" onClick={() => accept(inv)}>Accept invitation</button>
              </div>
            ))}
          </div>
        )}

        <div className="onboard-grid">
          <form className="panel" onSubmit={create} noValidate>
            <h2>Workspace details</h2>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="field">
              <label htmlFor="ws-name">Workspace name</label>
              <input id="ws-name" className="input" placeholder="e.g. Acme Corp" value={name} maxLength={80} onChange={(e) => onName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ws-slug">Workspace URL</label>
              <div className="input-prefix">
                <span>{PREFIX}</span>
                <input id="ws-slug" className="input" placeholder="acme-corp" value={slug} maxLength={40} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} />
              </div>
              <span className="hint">Lowercase letters, numbers and hyphens.</span>
            </div>
            <div className="field">
              <label htmlFor="ws-role">Your role</label>
              <input id="ws-role" className="input" value="Workspace owner" readOnly />
            </div>
            <div className="panel-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}</button></div>
          </form>
          <aside className="onboard-aside">
            <h2>Your team,<br />in sync.</h2>
            <p>A workspace keeps your members, conversations, and settings together.</p>
            <div className="badge-circle" aria-hidden="true">CW</div>
          </aside>
        </div>
      </div>
    </div>
  );
}
