import { useState } from 'react';
import { api } from '../../lib/api.js';
import { friendly } from '../../lib/errors.js';
import { dateTime } from '../../lib/format.js';
import { usePlatform } from '../../lib/usePlatform.js';
import { PageState } from '../../components/PlatformBits.jsx';

const STATUS_CLASS = { active: '', suspended: 'badge-warn', closed: 'badge-muted' };

export default function Customers() {
  const { data, loading, error, reload } = usePlatform('/platform/customers');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  async function patch(id, body, label) {
    if (body.status === 'suspended' && !window.confirm('Suspend this workspace? Members will be unable to post.')) return;
    setErr(''); setMsg('');
    try { await api(`/platform/customers/${id}`, { method: 'PATCH', body }); setMsg(`${label} (audit logged).`); reload(); }
    catch (e) { setErr(friendly(e)); }
  }
  const rows = (data ?? []).filter((w) => `${w.name} ${w.slug} ${w.ownerEmail ?? ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <h1>Customers</h1>
      <p style={{ color: 'var(--muted)', margin: '6px 0 24px' }}>Workspaces, plans and lifecycle state. Every change is written to the audit log.</p>
      {msg && <div className="alert alert-success" role="status">{msg}</div>}
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <div className="toolbar"><input className="input" aria-label="Filter workspaces" placeholder="Filter by name, URL or owner…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <PageState loading={loading} error={error} onRetry={reload}>
        <section className="card table-wrap">
          <table className="table">
            <thead><tr><th>Workspace</th><th>Owner</th><th>Members</th><th>Plan</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id}>
                  <td><strong>{w.name}</strong><small>{w.slug}</small></td>
                  <td>{w.ownerName}<small>{w.ownerEmail}</small></td>
                  <td>{w.members}</td>
                  <td><select className="select" aria-label={`Plan for ${w.name}`} value={w.planId ?? ''} disabled={w.status === 'closed'} onChange={(e) => patch(w.id, { planId: e.target.value }, 'Plan changed')}>
                    <option value="free">Free</option><option value="pro">Pro</option><option value="business">Business</option></select></td>
                  <td><span className={`badge ${STATUS_CLASS[w.status]}`}>{w.status}</span></td>
                  <td>{dateTime(w.createdAt)}</td>
                  <td>{w.status === 'active' && <button className="btn btn-sm" onClick={() => patch(w.id, { status: 'suspended' }, 'Workspace suspended')}>Suspend</button>}
                    {w.status === 'suspended' && <button className="btn btn-sm" onClick={() => patch(w.id, { status: 'active' }, 'Workspace reactivated')}>Reactivate</button>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7}><div className="empty">No workspaces found.</div></td></tr>}
            </tbody>
          </table>
        </section>
      </PageState>
    </>
  );
}
