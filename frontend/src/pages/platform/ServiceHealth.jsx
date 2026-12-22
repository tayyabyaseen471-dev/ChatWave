import { usePlatform } from '../../lib/usePlatform.js';
import { HealthBars, PageState } from '../../components/PlatformBits.jsx';

export default function ServiceHealth() {
  const { data, loading, error, reload } = usePlatform('/platform/overview');
  const last = data?.samples.at(-1);
  const row = (label, probe) => (
    <tr><td>{label}</td><td>{probe ? <span className={`badge ${probe.ok ? '' : 'badge-danger'}`}>{probe.ok ? 'OK' : 'Failing'}</span> : '—'}</td><td>{probe ? `${probe.ms} ms` : '—'}</td></tr>
  );
  return (
    <>
      <h1>Service health</h1>
      <p style={{ color: 'var(--muted)', margin: '6px 0 24px' }}>Availability probes run by the backend every 30 seconds (in-memory; restart clears history).</p>
      <PageState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <section className="card">
              <div className="card-head"><h2>Current status</h2><button className="btn btn-sm" onClick={reload}>Refresh</button></div>
              <div className="table-wrap"><table className="table"><thead><tr><th>Component</th><th>Status</th><th>Latency</th></tr></thead>
                <tbody>{row('PostgreSQL (via API)', last?.database)}{row('Supabase Auth', last?.auth)}
                  <tr><td>Supabase Realtime</td><td><span className="badge badge-muted">Not probed</span></td><td>—</td></tr></tbody></table></div>
            </section>
            <section className="card"><h2>Database latency</h2><HealthBars samples={data.samples} /></section>
          </>
        )}
      </PageState>
    </>
  );
}
