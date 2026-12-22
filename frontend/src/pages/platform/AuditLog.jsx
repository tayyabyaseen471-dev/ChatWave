import { useState } from 'react';
import { usePlatform } from '../../lib/usePlatform.js';
import { dateTime } from '../../lib/format.js';
import { EVENT_LABEL, PageState } from '../../components/PlatformBits.jsx';

export default function AuditLog() {
  const [type, setType] = useState('');
  const { data, loading, error, reload } = usePlatform(`/platform/audit?limit=100${type ? `&eventType=${encodeURIComponent(type)}` : ''}`);
  return (
    <>
      <h1>Audit log</h1>
      <p style={{ color: 'var(--muted)', margin: '6px 0 24px' }}>Security-relevant administrative and subscription events (SEC-10, FR-56). Message content is never logged.</p>
      <div className="toolbar">
        <select className="select" aria-label="Filter by event type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All events</option>
          {Object.entries(EVENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" onClick={reload}>Refresh</button>
      </div>
      <PageState loading={loading} error={error} onRetry={reload}>
        <section className="card table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Event</th><th>Target</th><th>Details</th></tr></thead>
            <tbody>
              {(data ?? []).map((e) => (
                <tr key={e.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{dateTime(e.created_at)}</td>
                  <td>{EVENT_LABEL[e.event_type] ?? e.event_type}<small>actor: {e.actor_id ? e.actor_id.slice(0, 8) : 'system'}</small></td>
                  <td>{e.target_type}<small>{e.target_id?.slice(0, 8)}</small></td>
                  <td><code style={{ fontSize: 11 }}>{Object.keys(e.metadata ?? {}).length ? JSON.stringify(e.metadata) : '—'}</code></td>
                </tr>
              ))}
              {data && !data.length && <tr><td colSpan={4}><div className="empty">No events.</div></td></tr>}
            </tbody>
          </table>
        </section>
      </PageState>
    </>
  );
}
