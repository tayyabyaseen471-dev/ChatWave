import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useChat } from '../contexts/ChatContext.jsx';
import { useSubscription } from '../contexts/WorkspaceContext.jsx';
import { dateTime, dayKey, dayLabel, escapeLike } from '../lib/format.js';
import { friendly } from '../lib/errors.js';
import Topbar from '../components/Topbar.jsx';
import Icon from '../components/Icon.jsx';
import Avatar from '../components/Avatar.jsx';
import MessageItem from '../components/MessageItem.jsx';
import ConversationMembersModal from '../components/ConversationMembersModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const GAP_MS = 5 * 60 * 1000;

export default function Chat() {
  const { conversationId } = useParams();
  const { workspace } = useOutletContext();
  const chat = useChat();
  const navigate = useNavigate();

  const conv = chat.conversations.find((c) => c.id === conversationId);

  if (!conversationId) {
    if (chat.convStatus === 'loading') return <><Topbar title="Loading…" /><div className="center-screen"><span className="spinner" /></div></>;
    const first = chat.conversations.find((c) => c.is_default) ?? chat.conversations[0];
    if (first) return <Navigate to={`/w/${workspace.id}/c/${first.id}`} replace />;
    return (
      <>
        <Topbar title={workspace.name} />
        <div className="center-screen"><div className="empty"><strong>No conversations yet</strong>Use the “+” buttons in the sidebar to start a direct message or create a group.</div></div>
      </>
    );
  }
  if (chat.convStatus === 'loading') return <><Topbar title="Loading…" /><div className="center-screen"><span className="spinner" /></div></>;
  if (chat.convStatus === 'ready' && !conv) {
    return (
      <>
        <Topbar title="Conversation unavailable" />
        <div className="center-screen"><div className="empty"><strong>You don’t have access to this conversation</strong>It may not exist, or you are not a member.
          <div style={{ marginTop: 16 }}><button className="btn btn-primary" onClick={() => navigate(`/w/${workspace.id}`)}>Back to conversations</button></div></div></div>
      </>
    );
  }
  if (!conv) return <><Topbar title="Conversation" /><div className="center-screen"><div className="alert alert-error">{chat.convError}</div></div></>;
  return <Thread key={conv.id} conv={conv} workspace={workspace} />;
}

function Thread({ conv, workspace }) {
  const chat = useChat();
  const { profile } = useAuth();
  const sub = useSubscription(workspace.id);
  const navigate = useNavigate();
  const thread = chat.threads[conv.id] ?? { items: [], status: 'loading', hasMore: false };
  const members = chat.convMembers[conv.id] ?? [];
  const typingIds = Object.keys(chat.typing[conv.id] ?? {});
  const [showMembers, setShowMembers] = useState(false);
  const [searching, setSearching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const scroller = useRef(null);
  const stick = useRef(true);
  const canWrite = workspace.status === 'active';

  const isDirect = conv.type === 'direct';
  const title = isDirect ? conv.other_display_name ?? 'Direct message' : `# ${conv.title}`;
  const onlineCount = members.filter((m) => chat.online.includes(m.user_id)).length;
  const subtitle = isDirect ? (chat.online.includes(conv.other_user_id) ? 'Online' : 'Offline') : `${onlineCount} ${onlineCount === 1 ? 'member' : 'members'} online`;

  const nameOf = (id) => chat.people[id]?.display_name ?? members.find((m) => m.user_id === id)?.display_name;

  // Keep pinned to the bottom for new messages unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [thread.items.length, typingIds.length]);
  const onScroll = () => { const el = scroller.current; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };

  const rows = useMemo(() => {
    const out = [];
    let prev = null;
    for (const m of thread.items) {
      const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
      const header = newDay || prev.sender_id !== m.sender_id || new Date(m.created_at) - new Date(prev.created_at) > GAP_MS;
      out.push({ m, newDay, header });
      prev = m;
    }
    return out;
  }, [thread.items]);

  const connLabel = { reconnecting: 'Reconnecting…', offline: 'Offline', connecting: 'Connecting…' }[chat.connection];
  const myRole = conv.my_role;

  return (
    <>
      <Topbar
        title={title}
        subtitle={subtitle}
        right={(
          <>
            {connLabel && <span className="conn" role="status">{connLabel}</span>}
            <button className="btn-icon" aria-label="Search messages" onClick={() => setSearching((s) => !s)}><Icon name="search" size={22} /></button>
            <span className="rel">
              <button className="btn-icon" aria-label="Conversation options" aria-haspopup="menu" onClick={() => setMenuOpen((o) => !o)}><Icon name="more" size={22} /></button>
              {menuOpen && (
                <div className="menu" style={{ right: 0, top: 42 }} role="menu" onMouseLeave={() => setMenuOpen(false)}>
                  {!isDirect && <button role="menuitem" onClick={() => { setMenuOpen(false); setShowMembers(true); }}><Icon name="users" size={16} /> Members</button>}
                  <button role="menuitem" onClick={() => { setMenuOpen(false); setSearching(true); }}><Icon name="search" size={16} /> Search messages</button>
                </div>
              )}
            </span>
            <Avatar name={profile?.display_name} id={profile?.id} size={34} />
          </>
        )}
      />

      <div className="chat">
        {searching && <SearchPanel convId={conv.id} nameOf={nameOf} onClose={() => setSearching(false)} />}
        <div className="messages" ref={scroller} onScroll={onScroll}>
          <div className="messages-inner">
            {thread.status === 'loading' && !thread.items.length && <div className="empty"><span className="spinner" /></div>}
            {thread.status === 'error' && (
              <div className="alert alert-error" role="alert">{thread.error} <button className="btn-link" onClick={() => chat.retryThread(conv.id)}>Retry</button></div>
            )}
            {thread.hasMore && <button className="btn btn-sm load-older" onClick={() => chat.loadOlder(conv.id)}>Load older messages</button>}
            {thread.status === 'ready' && !thread.items.length && (
              <div className="empty"><strong>No messages yet</strong>Say hello to start the conversation.</div>
            )}
            {rows.map(({ m, newDay, header }) => (
              <div key={m.id}>
                {newDay && <div className="day-sep">{dayLabel(m.created_at)}</div>}
                <MessageItem msg={m} sender={{ display_name: nameOf(m.sender_id) }} own={m.sender_id === chat.me} showHeader={header}
                  onRetry={(id) => chat.retryMessage(conv.id, id)} onDiscard={(id) => chat.discardMessage(conv.id, id)}
                  onEdit={chat.editMessage} onDelete={chat.deleteMessage} />
              </div>
            ))}
            <div className="typing" aria-live="polite">
              {typingIds.length > 0 && <>{typingIds.map(nameOf).filter(Boolean).slice(0, 2).join(' and ') || 'Someone'} {typingIds.length > 1 ? 'are' : 'is'} typing <i>•••</i></>}
            </div>
          </div>
        </div>

        {canWrite ? <Composer convId={conv.id} placeholder={`Type a message in ${isDirect ? conv.other_display_name : `#${conv.title}`}…`} onSend={chat.sendMessage} onTyping={chat.notifyTyping} onSent={() => { stick.current = true; }} />
          : <div className="composer-wrap"><div className="alert alert-info" style={{ maxWidth: 1028, margin: '0 auto' }}>This workspace is {workspace.status}. Conversations are read-only.</div></div>}
        <div className="composer-wrap" style={{ paddingTop: 0 }}>
          <div className="chat-footnote">
            {sub.plan ? `Workspace plan: ${sub.plan.name}  ·  ${sub.usage.members ?? '—'} of ${sub.plan.max_members} members` : ''}
          </div>
        </div>
      </div>

      {showMembers && (
        <ConversationMembersModal conversation={conv} members={members} people={chat.people} meId={chat.me} online={chat.online}
          isAdmin={myRole === 'admin'} canLeave
          onAdd={(uid) => chat.addToGroup(conv.id, uid)} onRemove={(uid) => chat.removeFromGroup(conv.id, uid)}
          onClose={(left) => { setShowMembers(false); if (left) navigate(`/w/${workspace.id}`); }} />
      )}
    </>
  );
}

function Composer({ convId, placeholder, onSend, onTyping, onSent }) {
  const [text, setText] = useState('');
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, [convId]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } }, [text]);

  function send() {
    if (!text.trim()) return;
    onSend(convId, text);
    setText('');
    onSent();
  }
  return (
    <div className="composer-wrap">
      <div className="composer">
        <textarea ref={ref} rows={1} value={text} maxLength={4000} placeholder={placeholder} aria-label="Message"
          onChange={(e) => { setText(e.target.value); if (e.target.value) onTyping(); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <div className="composer-foot">
          <span>Enter to send · Shift+Enter for a new line{text.length > 3500 ? ` · ${4000 - text.length} characters left` : ''}</span>
          <button className="btn btn-primary" style={{ height: 42, minWidth: 94 }} disabled={!text.trim()} onClick={send}>Send</button>
        </div>
      </div>
    </div>
  );
}

function SearchPanel({ convId, nameOf, onClose }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); return undefined; }
    const t = setTimeout(async () => {
      const { data, error: err } = await supabase.from('messages').select('id,sender_id,body,created_at').eq('conversation_id', convId).is('deleted_at', null)
        .ilike('body', `%${escapeLike(term)}%`).order('created_at', { ascending: false }).limit(30);
      if (err) setError(friendly(err)); else { setError(''); setHits(data); }
    }, 300);
    return () => clearTimeout(t);
  }, [q, convId]);
  return (
    <div className="search-panel" role="search">
      <div style={{ display: 'flex' }}>
        <input className="input" autoFocus placeholder="Search this conversation…" aria-label="Search messages" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-icon" style={{ height: 42, width: 42, borderRadius: 0 }} aria-label="Close search" onClick={onClose}><Icon name="x" size={18} /></button>
      </div>
      <div className="search-results">
        {error && <div className="alert alert-error" style={{ margin: 12 }}>{error}</div>}
        {hits && !hits.length && <div className="empty">No messages match “{q.trim()}”.</div>}
        {hits?.map((h) => <div className="search-hit" key={h.id}><small>{nameOf(h.sender_id) ?? 'Unknown'} · {dateTime(h.created_at)}</small>{h.body}</div>)}
      </div>
    </div>
  );
}
