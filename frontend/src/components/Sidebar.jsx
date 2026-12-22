import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useChat } from '../contexts/ChatContext.jsx';
import { useWorkspaces } from '../contexts/WorkspaceContext.jsx';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import CreateGroupModal from './CreateGroupModal.jsx';
import NewDirectModal from './NewDirectModal.jsx';

function useOutside(ref, onOutside) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOutside]);
}

export default function Sidebar({ workspace, role, activeConversationId }) {
  const navigate = useNavigate();
  const { profile, signOut, isPlatformAdmin } = useAuth();
  const { memberships, invitations } = useWorkspaces();
  const chat = useChat();
  const [wsMenu, setWsMenu] = useState(false);
  const [meMenu, setMeMenu] = useState(false);
  const [modal, setModal] = useState(null); // 'group' | 'dm'
  const wsRef = useRef(null);
  const meRef = useRef(null);
  useOutside(wsRef, () => setWsMenu(false));
  useOutside(meRef, () => setMeMenu(false));

  const groups = chat.conversations.filter((c) => c.type === 'group');
  const directs = chat.conversations.filter((c) => c.type === 'direct');
  const writable = workspace.status === 'active';
  const go = (id) => navigate(`/w/${workspace.id}/c/${id}`);

  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <div className="ws-switch" ref={wsRef}>
        <button onClick={() => setWsMenu((v) => !v)} aria-haspopup="menu" aria-expanded={wsMenu}>
          <span>{workspace.name}</span><Icon name="chevron" size={18} />
        </button>
        {wsMenu && (
          <div className="menu" role="menu">
            {memberships.map((m) => (
              <button key={m.id} role="menuitem" className={m.id === workspace.id ? 'current' : ''} onClick={() => { setWsMenu(false); navigate(`/w/${m.id}`); }}>
                {m.name}{m.status !== 'active' && <span className="badge badge-muted" style={{ marginLeft: 'auto' }}>{m.status}</span>}
              </button>
            ))}
            <div className="sep" />
            <button role="menuitem" onClick={() => navigate('/onboarding')}>
              <Icon name="plus" size={16} /> Create or join a workspace{invitations.length > 0 && <span className="count" style={{ marginLeft: 'auto' }}>{invitations.length}</span>}
            </button>
          </div>
        )}
      </div>

      <div className="side-scroll">
        {chat.convStatus === 'error' && (
          <div className="alert alert-error">{chat.convError} <button className="btn-link" onClick={chat.reloadConversations}>Retry</button></div>
        )}
        <div className="side-group">
          <div className="side-label">Workspace {writable && <button onClick={() => setModal('group')} aria-label="Create group conversation" title="Create group"><Icon name="plus" size={16} /></button>}</div>
          {groups.map((c) => (
            <button key={c.id} className={`conv ${c.id === activeConversationId ? 'active' : ''} ${Number(c.unread_count) ? 'unread' : ''}`} onClick={() => go(c.id)}>
              <span aria-hidden="true">#</span><span className="name">{c.title}</span>
              {Number(c.unread_count) > 0 && <span className="count" aria-label={`${c.unread_count} unread`}>{c.unread_count}</span>}
            </button>
          ))}
          {chat.convStatus === 'ready' && !groups.length && <div className="hint" style={{ padding: '0 16px' }}>No group conversations yet.</div>}
        </div>

        <div className="side-group">
          <div className="side-label">Direct messages {writable && <button onClick={() => setModal('dm')} aria-label="New direct message" title="New direct message"><Icon name="plus" size={16} /></button>}</div>
          {directs.map((c) => (
            <button key={c.id} className={`conv dm ${c.id === activeConversationId ? 'active' : ''} ${Number(c.unread_count) ? 'unread' : ''}`} onClick={() => go(c.id)}>
              <Avatar name={c.other_display_name} id={c.other_user_id} size={34} />
              <span className="name">{c.other_display_name ?? 'Unknown'}</span>
              {Number(c.unread_count) > 0 && <span className="count" aria-label={`${c.unread_count} unread`}>{c.unread_count}</span>}
              {chat.online.includes(c.other_user_id) && <span className="dot" title="Online" />}
            </button>
          ))}
          {chat.convStatus === 'ready' && !directs.length && <div className="hint" style={{ padding: '0 16px' }}>No direct messages yet.</div>}
        </div>
      </div>

      <div className="me-card" ref={meRef}>
        <Avatar name={profile?.display_name} id={profile?.id} size={34} />
        <button className="who" onClick={() => setMeMenu((v) => !v)} aria-haspopup="menu" aria-expanded={meMenu}>
          <strong>{profile?.display_name ?? '…'}</strong><small>{role}</small>
        </button>
        {meMenu && (
          <div className="menu" role="menu">
            <Link to={`/w/${workspace.id}/settings`} role="menuitem" onClick={() => setMeMenu(false)}>Profile & settings</Link>
            {isPlatformAdmin && <Link to="/platform" role="menuitem">Platform console</Link>}
            <div className="sep" />
            <button role="menuitem" onClick={signOut}><Icon name="logout" size={16} /> Sign out</button>
          </div>
        )}
      </div>

      {modal === 'group' && (
        <CreateGroupModal people={chat.people} meId={chat.me} onClose={() => setModal(null)}
          onCreate={async (title, ids) => { const id = await chat.createGroup(title, ids); setModal(null); go(id); }} />
      )}
      {modal === 'dm' && (
        <NewDirectModal people={chat.people} meId={chat.me} online={chat.online} onClose={() => setModal(null)}
          onPick={async (uid) => { const id = await chat.openDirect(uid); setModal(null); go(id); }} />
      )}
    </aside>
  );
}
