import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';

// Screen 04 — Create a group conversation (FR-16, FR-17).
export default function CreateGroupModal({ people, meId, onCreate, onClose }) {
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const candidates = useMemo(() => Object.values(people)
    .filter((p) => p.id !== meId && (p.display_name + ' ' + (p.email ?? '')).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.display_name.localeCompare(b.display_name)), [people, meId, query]);

  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return setError('Enter a group name.');
    setBusy(true); setError('');
    try { await onCreate(title.trim(), [...picked]); } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <Modal title="Create a group conversation" subtitle="Bring the right people into one conversation." onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="field">
          <label htmlFor="g-name">Group name</label>
          <input id="g-name" className="input" style={{ height: 46 }} placeholder="e.g. Product launch" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="g-search">Add members</label>
          <input id="g-search" className="input" style={{ height: 46 }} placeholder="Search workspace members…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="member-list" role="group" aria-label="Workspace members">
          {candidates.map((p) => (
            <button type="button" key={p.id} className="member-pick" onClick={() => toggle(p.id)} aria-pressed={picked.has(p.id)}>
              <Avatar name={p.display_name} id={p.id} />
              <span className="nm">{p.display_name}</span>
              <span className="rl">{p.role}</span>
              <span className={`check ${picked.has(p.id) ? 'on' : ''}`}>{picked.has(p.id) ? '✓' : ''}</span>
            </button>
          ))}
          {!candidates.length && <div className="empty">No members found.</div>}
        </div>
        <div className="modal-actions">
          <span className="grow">{picked.size} {picked.size === 1 ? 'member' : 'members'} selected</span>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</button>
        </div>
      </form>
    </Modal>
  );
}
