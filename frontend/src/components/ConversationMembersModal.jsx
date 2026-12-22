import { useState } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';

// FR-19: group administrators manage membership. Workspace admins get no automatic access (BR-04).
export default function ConversationMembersModal({ conversation, members, people, meId, online, isAdmin, canLeave, onAdd, onRemove, onClose }) {
  const [error, setError] = useState('');
  const [adding, setAdding] = useState('');
  const memberIds = new Set(members.map((m) => m.user_id));
  const addable = Object.values(people).filter((p) => !memberIds.has(p.id)).sort((a, b) => a.display_name.localeCompare(b.display_name));
  const run = async (fn) => { setError(''); try { await fn(); } catch (e) { setError(e.message); } };

  return (
    <Modal title={`# ${conversation.title}`} subtitle={`${members.length} ${members.length === 1 ? 'member' : 'members'}`} onClose={onClose}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="member-list">
        {members.map((m) => (
          <div className="member-pick" key={m.user_id}>
            <Avatar name={m.display_name} id={m.user_id} />
            <span className="nm">{m.display_name}{m.user_id === meId && ' (you)'}</span>
            {online.includes(m.user_id) && <span className="dot" title="Online" />}
            <span className="rl">{m.role}</span>
            {isAdmin && m.user_id !== meId && !conversation.is_default && (
              <button className="btn btn-sm" onClick={() => run(() => onRemove(m.user_id))}>Remove</button>
            )}
          </div>
        ))}
      </div>
      {isAdmin && (
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <select className="select sm" aria-label="Add a member" value={adding} onChange={(e) => setAdding(e.target.value)}>
            <option value="">Add a workspace member…</option>
            {addable.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!adding} onClick={() => run(async () => { await onAdd(adding); setAdding(''); })}>Add</button>
        </div>
      )}
      <div className="modal-actions">
        {canLeave && !conversation.is_default && <button className="btn btn-danger grow" style={{ marginRight: 'auto' }} onClick={() => run(async () => { await onRemove(meId); onClose(true); })}>Leave group</button>}
        <button className="btn" onClick={() => onClose()}>Close</button>
      </div>
    </Modal>
  );
}
