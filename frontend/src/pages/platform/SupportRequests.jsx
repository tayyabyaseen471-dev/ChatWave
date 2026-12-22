import { useState } from 'react';
import { api } from '../../lib/api.js';
import { friendly } from '../../lib/errors.js';
import { dateTime } from '../../lib/format.js';
import { usePlatform } from '../../lib/usePlatform.js';
import { PageState } from '../../components/PlatformBits.jsx';

const CATEGORY = { support: 'Support', abuse: 'Abuse report', plan_change: 'Plan change', data_request: 'Data request' };

export default function SupportRequests() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = usePlatform(`/platform/support${status ? `?status=${status}` : ''}`);
  const [err, setErr] = useState('');

  async function setState(id, next) {
    setErr('');
    try { await api(`/platform/support/${id}`, { method: 'PATCH', body: { status: next } }); reload(); } catch (e) { setErr(friendly(e)); }
  }
  return (
    <>
      <h1>Support requests</h1>
      <p style={{ color: 'var(--muted)', margin: '6px 0 24px' }}>User reports, abuse reports, plan-change and data requests (FR-57).</p>
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <div className="toolbar">
        <select className="select" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
        </select>
      </div>
      <PageState loading={loading} error={error} onRetry={reload}>
        <div style={{ display: 'grid', gap: 14 }}>
          {(data ?? []).map((r) => (
            <section className="card" style={{ marginBottom: 0 }} key={r.id}>
              <div className="card-head" style={{ marginBottom: 10 }}>
                <div><h2 style={{ fontSize: 15 }}>{r.subject}</h2><p className="sub">{CATEGORY[r.category]} · {r.requester?.display_name} ({r.requester?.email}){r.workspaces?.name ? ` · ${r.workspaces.name}` : ''} · {dateTime(r.created_at)}</p></div>
                <select className="select" style={{ width: 150, height: 36 }} aria-label="Status" value={r.status} onChange={(e) => setState(r.id, e.target.value)}>
                  <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                </select>
              </div>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--ink-2)' }}>{r.body}</p>
            </section>
          ))}
          {data && !data.length && <div className="empty"><strong>No requests</strong>Nothing to review.</div>}
        </div>
      </PageState>
    </>
  );
}
