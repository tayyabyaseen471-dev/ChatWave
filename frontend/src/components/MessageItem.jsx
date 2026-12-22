import { useState } from 'react';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import { timeOf } from '../lib/format.js';

const EDIT_MS = 15 * 60 * 1000;
const DELETE_MS = 48 * 3600 * 1000;

export default function MessageItem({ msg, sender, own, showHeader, onRetry, onDiscard, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.body);
  const [err, setErr] = useState('');
  const age = Date.now() - new Date(msg.created_at).getTime();
  const deleted = Boolean(msg.deleted_at);
  const persisted = !msg._state;
  const canEdit = own && persisted && !deleted && age < EDIT_MS;
  const canDelete = own && persisted && !deleted && age < DELETE_MS;

  async function save() {
    const body = draft.trim();
    if (!body || body === msg.body) return setEditing(false);
    try { await onEdit(msg, body); setEditing(false); setErr(''); } catch (e) { setErr(e.message); }
  }
  async function remove() {
    if (!window.confirm('Delete this message for everyone?')) return;
    try { await onDelete(msg); } catch (e) { setErr(e.message); }
  }

  const name = sender?.display_name ?? 'Unknown member';
  return (
    <div className={`msg ${own ? 'own' : ''} ${showHeader ? 'first' : ''}`}>
      {showHeader && (
        <>
          <div className="gutter">{!own && <Avatar name={name} id={msg.sender_id} size={34} />}</div>
          <div className="meta"><strong>{own ? 'You' : name}</strong><time dateTime={msg.created_at}>{timeOf(msg.created_at)}</time></div>
        </>
      )}
      <div className="bubble-wrap" style={!showHeader ? { gridRow: 'auto' } : undefined}>
        {editing ? (
          <div style={{ width: 'min(540px,100%)' }}>
            <textarea className="textarea" aria-label="Edit message" value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } if (e.key === 'Escape') setEditing(false); }} autoFocus />
            <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-sm btn-primary" onClick={save}>Save</button>
            </div>
          </div>
        ) : (
          <>
            {(canEdit || canDelete) && (
              <div className="msg-actions">
                {canEdit && <button className="btn-icon" aria-label="Edit message" onClick={() => { setDraft(msg.body); setEditing(true); }}><Icon name="edit" size={16} /></button>}
                {canDelete && <button className="btn-icon" aria-label="Delete message" onClick={remove}><Icon name="trash" size={16} /></button>}
              </div>
            )}
            <div className={`bubble ${deleted ? 'deleted' : ''} ${msg._state === 'sending' ? 'pending' : ''} ${msg._state === 'failed' ? 'failed' : ''}`}>
              {deleted ? 'This message was deleted' : msg.body}
              {msg.edited_at && !deleted && <span className="edited">(edited)</span>}
            </div>
          </>
        )}
      </div>
      {msg._state === 'sending' && <div className="msg-state">Sending…</div>}
      {msg._state === 'failed' && (
        <div className="msg-state err" role="alert">
          {msg._error} <button className="btn-link" style={{ fontSize: 11 }} onClick={() => onRetry(msg.id)}>Retry</button> · <button className="btn-link" style={{ fontSize: 11 }} onClick={() => onDiscard(msg.id)}>Discard</button>
        </div>
      )}
      {err && <div className="msg-state err" role="alert">{err}</div>}
    </div>
  );
}
