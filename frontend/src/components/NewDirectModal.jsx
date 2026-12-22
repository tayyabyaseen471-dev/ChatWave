import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';

// FR-14: start (or reuse) a one-to-one conversation.
export default function NewDirectModal({ people, meId, online, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const list = useMemo(() => Object.values(people)
    .filter((p) => p.id !== meId && (p.display_name + ' ' + (p.email ?? '')).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.display_name.localeCompare(b.display_name)), [people, meId, query]);

  async function pick(id) { setError(''); try { await onPick(id); } catch (err) { setError(err.message); } }

  return (
    <Modal title="New direct message" subtitle="Choose a workspace member to message privately." onClose={onClose}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <input className="input" style={{ height: 46 }} aria-label="Search members" placeholder="Search workspace members…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="member-list">
        {list.map((p) => (
          <button type="button" key={p.id} className="member-pick" onClick={() => pick(p.id)}>
            <Avatar name={p.display_name} id={p.id} />
            <span className="nm">{p.display_name}<small style={{ display: 'block', color: 'var(--faint)', fontWeight: 400 }}>{p.email}</small></span>
            {online.includes(p.id) && <span className="dot" title="Online" />}
          </button>
        ))}
        {!list.length && <div className="empty">No other members yet. Invite people from Workspace settings.</div>}
      </div>
      <div className="modal-actions"><button className="btn" onClick={onClose}>Close</button></div>
    </Modal>
  );
}
