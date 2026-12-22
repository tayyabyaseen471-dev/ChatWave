import { usePlatform } from '../../lib/usePlatform.js';
import { dateTime } from '../../lib/format.js';
import { EVENT_LABEL, HealthBars, PageState } from '../../components/PlatformBits.jsx';

export default function Overview() {
  const { data, loading, error, reload } = usePlatform('/platform/overview');
  const cards = data && [
    ['Active workspaces', data.activeWorkspaces, 'From the database'],
    ['Active users', data.activeUsers, 'Registered, not suspended'],
    ['Platform health', { healthy: 'Healthy', degraded: 'Degraded', unknown: '—' }[data.health], data.health === 'unknown' ? 'Waiting for first probe' : 'Database + Auth probes'],
    ['Open support requests', data.openSupportRequests, 'Open or in progress'],
  ];
  return (
    <>
      <h1>Platform overview</h1>
      <p className="lead" style={{ color: 'var(--muted)', margin: '6px 0 0' }}>Operational signals and customer lifecycle activity.</p>
      <PageState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="metrics">{cards.map(([k, v, n]) => <div className="metric" key={k}><div className="k">{k}</div><div className="v">{v}</div><div className="n">{n}</div></div>)}</div>
            <div className="pgrid">
              <section className="card"><h2>Service health</h2><p className="sub">Database response time, last {data.samples.length} probes. Realtime is not probed server-side.</p><HealthBars samples={data.samples} /></section>
              <section className="card"><h2>Recent audit events</h2>
                <div className="timeline">
                  {data.recentAudit.length === 0 && <div className="empty">No events recorded yet.</div>}
                  {data.recentAudit.map((e) => <div className="tl" key={e.id}><div><strong>{EVENT_LABEL[e.event_type] ?? e.event_type}</strong><small>{dateTime(e.created_at)}</small></div></div>)}
                </div>
              </section>
            </div>
          </>
        )}
      </PageState>
    </>
  );
}
