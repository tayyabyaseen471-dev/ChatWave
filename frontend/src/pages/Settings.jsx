import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { api } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useChat } from '../contexts/ChatContext.jsx';
import { useWorkspaces, useSubscription } from '../contexts/WorkspaceContext.jsx';
import { friendly } from '../lib/errors.js';
import { dateTime } from '../lib/format.js';
import Topbar from '../components/Topbar.jsx';
import Avatar from '../components/Avatar.jsx';
import Modal from '../components/Modal.jsx';
import Icon from '../components/Icon.jsx';

const PREFIX = import.meta.env.VITE_WORKSPACE_URL_PREFIX ?? 'chatwave.com/';
const ROLE = { owner: 'Owner', admin: 'Admin', member: 'Member' };

// Screen 05 — Workspace settings (FR-08..11, FR-03, FR-58, FR-59).
export default function Settings() {
  const { workspace, role } = useOutletContext();
  const { profile, updateProfile, signOut } = useAuth();
  const { refresh } = useWorkspaces();
  const chat = useChat();
  const sub = useSubscription(workspace.id);
  const navigate = useNavigate();
  const isAdmin = role === 'owner' || role === 'admin';
  const isOwner = role === 'owner';
  const active = workspace.status === 'active';

  const [name, setName] = useState(workspace.name);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [menuFor, setMenuFor] = useState(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [myName, setMyName] = useState(profile?.display_name ?? '');
  const flash = (type, text) => setMsg({ type, text });

  useEffect(() => setName(workspace.name), [workspace.name]);
  useEffect(() => setMyName(profile?.display_name ?? ''), [profile?.display_name]);

  const load = useCallback(async () => {
    const m = await supabase.from('workspace_members').select('user_id,role,joined_at,profiles(display_name,email)').eq('workspace_id', workspace.id).order('joined_at');
    setMembers(m.data ?? []);
    if (isAdmin) {
      const i = await supabase.from('workspace_invitations').select('id,invited_email,role,status,expires_at,created_at').eq('workspace_id', workspace.id).eq('status', 'pending').order('created_at', { ascending: false });
      setInvites(i.data ?? []);
    }
  }, [workspace.id, isAdmin]);
  useEffect(() => { load(); }, [load, chat.people]);

  async function saveWorkspace(e) {
    e.preventDefault();
    const { error } = await supabase.from('workspaces').update({ name: name.trim() }).eq('id', workspace.id);
    if (error) return flash('error', friendly(error));
    await refresh(); flash('success', 'Workspace updated.');
  }
  async function saveProfile(e) {
    e.preventDefault();
    try { await updateProfile({ display_name: myName.trim() }); flash('success', 'Profile updated.'); } catch (err) { flash('error', friendly(err)); }
  }
  async function rpc(fn, args, ok) {
    setMenuFor(null);
    const { error } = await supabase.rpc(fn, args);
    if (error) return flash('error', friendly(error));
    flash('success', ok); await Promise.all([load(), refresh()]); sub.reload();
  }
  async function revoke(id) {
    try { await api(`/workspaces/${workspace.id}/invitations/${id}`, { method: 'DELETE' }); flash('success', 'Invitation revoked.'); load(); } catch (err) { flash('error', friendly(err)); }
  }
  async function exportData() {
    try {
      const data = await api('/account/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'chatwave-export.json' });
      a.click(); URL.revokeObjectURL(url);
    } catch (err) { flash('error', friendly(err)); }
  }

  return (
    <>
      <Topbar title="Workspace settings" subtitle={workspace.name} />
      <div className="page">
        <div className="page-inner">
          <h1>Workspace settings</h1>
          <p className="lead">Manage your workspace, people, and access.</p>
          {msg.text && <div className={`alert alert-${msg.type === 'error' ? 'error' : 'success'}`} role={msg.type === 'error' ? 'alert' : 'status'}>{msg.text}</div>}
          {!active && <div className="alert alert-info">This workspace is {workspace.status}; changes are disabled.</div>}

          <section className="card" aria-labelledby="ws-profile">
            <h2 id="ws-profile">Workspace profile</h2>
            <form className="form-grid" onSubmit={saveWorkspace}>
              <div className="field"><label htmlFor="s-name">Workspace name</label><input id="s-name" className="input sm" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} disabled={!isAdmin || !active} /></div>
              <div className="field"><label htmlFor="s-url">Workspace URL</label><input id="s-url" className="input sm" value={`${PREFIX}${workspace.slug}`} readOnly /></div>
              {isAdmin && active && <div><button className="btn btn-primary btn-sm" disabled={!name.trim() || name.trim() === workspace.name}>Save changes</button></div>}
            </form>
          </section>

          <section className="card" aria-labelledby="members-h">
            <div className="card-head">
              <div><h2 id="members-h">Members</h2><p className="sub">Manage member roles and workspace access.</p></div>
              {isAdmin && active && <button className="btn btn-primary" onClick={() => setShowInvite(true)}>Invite members</button>}
            </div>
            {members.map((m) => {
              const mine = m.user_id === chat.me;
              const canManage = active && ((isOwner && m.role !== 'owner' && !mine) || (role === 'admin' && m.role === 'member'));
              return (
                <div className="row" key={m.user_id}>
                  <Avatar name={m.profiles?.display_name} id={m.user_id} />
                  <div className="grow"><strong>{m.profiles?.display_name}{mine && ' (you)'}</strong><small>{m.profiles?.email}</small></div>
                  {isOwner && m.role !== 'owner' && !mine && active ? (
                    <select className="role-pill" aria-label={`Role of ${m.profiles?.display_name}`} value={m.role} onChange={(e) => rpc('set_member_role', { p_workspace: workspace.id, p_user: m.user_id, p_role: e.target.value }, 'Role updated.')}>
                      <option value="admin">Admin</option><option value="member">Member</option>
                    </select>
                  ) : <span className="role-pill" style={{ display: 'inline-flex', alignItems: 'center' }}>{ROLE[m.role]}</span>}
                  <span className="rel" style={{ width: 36 }}>
                    {canManage && (
                      <>
                        <button className="btn-icon" aria-label={`Actions for ${m.profiles?.display_name}`} aria-haspopup="menu" onClick={() => setMenuFor(menuFor === m.user_id ? null : m.user_id)}><Icon name="more" /></button>
                        {menuFor === m.user_id && (
                          <div className="menu" role="menu">
                            <button className="danger" role="menuitem" onClick={() => { if (window.confirm(`Remove ${m.profiles?.display_name} from ${workspace.name}?`)) rpc('remove_member', { p_workspace: workspace.id, p_user: m.user_id }, 'Member removed.'); }}>Remove from workspace</button>
                          </div>
                        )}
                      </>
                    )}
                  </span>
                </div>
              );
            })}
            {isAdmin && invites.length > 0 && (
              <>
                <h3 style={{ fontSize: 13, margin: '24px 0 6px', color: 'var(--muted)' }}>Pending invitations</h3>
                {invites.map((i) => (
                  <div className="row" key={i.id}>
                    <div className="grow"><strong>{i.invited_email}</strong><small>{ROLE[i.role]} · expires {dateTime(i.expires_at)}</small></div>
                    <button className="btn btn-sm" onClick={() => revoke(i.id)}>Revoke</button>
                  </div>
                ))}
              </>
            )}
          </section>

          <section className="card" aria-labelledby="me-h">
            <h2 id="me-h">My profile</h2>
            <form className="form-grid" onSubmit={saveProfile}>
              <div className="field"><label htmlFor="p-name">Display name</label><input id="p-name" className="input sm" value={myName} maxLength={80} onChange={(e) => setMyName(e.target.value)} /></div>
              <div className="field"><label htmlFor="p-mail">E-mail</label><input id="p-mail" className="input sm" value={profile?.email ?? ''} readOnly /></div>
              <div><button className="btn btn-primary btn-sm" disabled={!myName.trim() || myName.trim() === profile?.display_name}>Save profile</button></div>
            </form>
          </section>

          <section className="card danger-zone" aria-labelledby="acc-h">
            <h2 id="acc-h">Account & data</h2>
            <p className="sub" style={{ marginBottom: 18 }}>Export your data, leave this workspace, or close things down. Destructive actions ask for confirmation.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn" onClick={exportData}>Export my data</button>
              {!isOwner && <button className="btn" onClick={async () => { if (window.confirm(`Leave ${workspace.name}?`)) { const { error } = await supabase.rpc('leave_workspace', { p_workspace: workspace.id }); if (error) flash('error', friendly(error)); else { await refresh(); navigate('/'); } } }}>Leave workspace</button>}
              {isOwner && active && <button className="btn btn-danger" onClick={() => setShowClose(true)}>Close workspace</button>}
              <button className="btn btn-danger" onClick={() => setShowDelete(true)}>Delete my account</button>
            </div>
          </section>
        </div>
      </div>

      {showInvite && <InviteModal workspace={workspace} isOwner={isOwner} onClose={() => setShowInvite(false)} onDone={() => { setShowInvite(false); flash('success', 'Invitation created. The invitee sees it after signing in with that e-mail address.'); load(); sub.reload(); }} />}
      {showClose && <ConfirmModal title="Close workspace" text={`This disables ${workspace.name} for everyone. Type the workspace name to confirm.`} expected={workspace.name} action="Close workspace"
        onClose={() => setShowClose(false)} onConfirm={async () => { await api(`/workspaces/${workspace.id}/close`, { method: 'POST', body: { confirmName: workspace.name } }); await refresh(); setShowClose(false); navigate('/'); }} />}
      {showDelete && <ConfirmModal title="Delete account" text="Your access is removed and your profile is anonymised. Your messages stay in their conversations as “Deleted user”. Type DELETE to confirm." expected="DELETE" action="Delete my account"
        onClose={() => setShowDelete(false)} onConfirm={async () => { await api('/account/delete', { method: 'POST', body: { confirm: 'DELETE' } }); await signOut(); }} />}
    </>
  );
}

function InviteModal({ workspace, isOwner, onClose, onDone }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api(`/workspaces/${workspace.id}/invitations`, { method: 'POST', body: { email: email.trim(), role } }); onDone(); }
    catch (err) { setError(friendly(err)); setBusy(false); }
  }
  return (
    <Modal title="Invite members" subtitle="They will see the invitation when they sign in with this e-mail address." onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="field"><label htmlFor="i-mail">E-mail address</label><input id="i-mail" type="email" className="input" style={{ height: 46 }} placeholder="colleague@company.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="i-role">Role</label>
          <select id="i-role" className="select" style={{ height: 46 }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="member">Member</option>{isOwner && <option value="admin">Admin</option>}
          </select></div>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !email.trim()}>{busy ? 'Sending…' : 'Send invitation'}</button></div>
      </form>
    </Modal>
  );
}

function ConfirmModal({ title, text, expected, action, onConfirm, onClose }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() { setBusy(true); setError(''); try { await onConfirm(); } catch (err) { setError(friendly(err)); setBusy(false); } }
  return (
    <Modal title={title} subtitle={text} onClose={onClose}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <input className="input" aria-label="Confirmation" style={{ height: 46 }} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={expected} />
      <div className="modal-actions"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={typed !== expected || busy} onClick={go}>{busy ? 'Working…' : action}</button></div>
    </Modal>
  );
}
