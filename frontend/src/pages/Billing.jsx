import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSubscription } from '../contexts/WorkspaceContext.jsx';
import { friendly } from '../lib/errors.js';
import { dateTime } from '../lib/format.js';
import Topbar from '../components/Topbar.jsx';
import Modal from '../components/Modal.jsx';

const STATUS_BADGE = { active: ['Active', ''], trialing: ['Trial', 'badge-warn'], past_due: ['Past due', 'badge-danger'], canceled: ['Canceled', 'badge-muted'] };

// Screen 06 — Plan & billing (FR-41..45, FR-52). Payment checkout is intentionally absent (TBD-03).
export default function Billing() {
  const { workspace, role } = useOutletContext();
  const { loading, plan, subscription, usage, plans, error } = useSubscription(workspace.id);
  const [detail, setDetail] = useState(null);
  const [manage, setManage] = useState(false);
  const isOwner = role === 'owner';

  if (loading) return <><Topbar title="Plan & billing" /><div className="center-screen"><span className="spinner" /></div></>;
  const members = usage.members ?? 0;
  const pct = plan ? Math.min(100, Math.round((members / plan.max_members) * 100)) : 0;
  const [statusText, statusClass] = STATUS_BADGE[subscription?.status] ?? ['Unknown', 'badge-muted'];

  return (
    <>
      <Topbar title="Plan & billing" subtitle={workspace.name} />
      <div className="page">
        <div className="page-inner" style={{ maxWidth: 1020 }}>
          <h1>Plan & billing</h1>
          <p className="lead">Review your workspace plan and usage.</p>
          {error && <div className="alert alert-error">Could not load plan data. Try again later.</div>}

          <div className="billing-top">
            <section className="card" style={{ marginBottom: 0 }} aria-label="Current plan">
              <div className="card-head" style={{ marginBottom: 0 }}>
                <span className="label" style={{ color: 'var(--muted)' }}>Current plan</span>
                <span className={`badge ${statusClass}`}>{statusText}</span>
              </div>
              <div className="plan-name">{plan?.name ?? 'No plan'}</div>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>{plan?.price_label ? `Price: ${plan.price_label} — pricing is illustrative until confirmed with the product owner` : ''}</p>
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: '12px 0 16px' }}>
                {subscription?.current_period_end ? `Next renewal: ${dateTime(subscription.current_period_end)}` : 'Next renewal: date to be configured'}
              </p>
              <button className="btn" onClick={() => setManage(true)}>Manage plan</button>
            </section>
            <section className="card" style={{ marginBottom: 0 }} aria-label="Workspace usage">
              <h2>Workspace usage</h2>
              <div className="meter" style={{ marginTop: 28 }}>
                <div className="top"><span>Members</span><b>{members} / {plan?.max_members ?? '—'}</b></div>
                <div className="bar" role="progressbar" aria-valuenow={members} aria-valuemin={0} aria-valuemax={plan?.max_members ?? 0}><i className={pct >= 90 ? 'warn' : ''} style={{ width: `${pct}%` }} /></div>
                {pct >= 100 && <p className="error-text" style={{ marginTop: 8 }}>Member limit reached. Ask your owner to upgrade the plan before inviting more people.</p>}
              </div>
              <div className="meter">
                <div className="top"><span>Storage</span><b>Not available</b></div>
                <div className="bar"><i style={{ width: 0 }} /></div>
                <p className="hint" style={{ marginTop: 8 }}>File sharing is not part of this release, so storage is not used.</p>
              </div>
            </section>
          </div>

          <h2 style={{ fontSize: 18, margin: '40px 0 16px' }}>Available plans</h2>
          <div className="plans">
            {plans.map((p) => (
              <div className={`plan-card ${p.id === plan?.id ? 'current' : ''}`} key={p.id}>
                <h3>{p.name}</h3>
                <div className="price">{p.price_label}</div>
                <p>{p.description}</p>
                <button className="btn" onClick={() => setDetail(p)}>View plan</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {detail && (
        <Modal title={detail.name} subtitle={detail.description} onClose={() => setDetail(null)} maxWidth={460}>
          <div className="row"><div className="grow">Price</div><strong style={{ display: 'inline' }}>{detail.price_label}</strong></div>
          <div className="row"><div className="grow">Maximum members</div><strong style={{ display: 'inline' }}>{detail.max_members}</strong></div>
          <p className="hint" style={{ marginTop: 14 }}>Limits are enforced by the platform when members are added. Final limits and pricing are pending approval.</p>
          <div className="modal-actions"><button className="btn" onClick={() => setDetail(null)}>Close</button></div>
        </Modal>
      )}
      {manage && <ManagePlan workspace={workspace} isOwner={isOwner} plans={plans} current={plan} onClose={() => setManage(false)} />}
    </>
  );
}

function ManagePlan({ workspace, isOwner, plans, current, onClose }) {
  const [target, setTarget] = useState(plans.find((p) => p.id !== current?.id)?.id ?? '');
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: false, done: false, error: '' });

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, done: false, error: '' });
    try {
      await api('/support', { method: 'POST', body: { workspaceId: workspace.id, category: 'plan_change', subject: `Plan change request: ${current?.name ?? '—'} → ${target}`, body: note.trim() || 'Please change my workspace plan.' } });
      setState({ busy: false, done: true, error: '' });
    } catch (err) { setState({ busy: false, done: false, error: friendly(err) }); }
  }
  return (
    <Modal title="Manage plan" subtitle="Online checkout is not enabled yet. Plan changes are handled by the ChatWave team." onClose={onClose} maxWidth={500}>
      {state.done ? <div className="alert alert-success">Request sent. You can follow up through support.</div> : !isOwner ? (
        <div className="alert alert-info">Only the workspace owner can request plan changes.</div>
      ) : (
        <form onSubmit={submit}>
          {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
          <div className="field"><label htmlFor="tp">Requested plan</label>
            <select id="tp" className="select" value={target} onChange={(e) => setTarget(e.target.value)}>{plans.filter((p) => p.id !== current?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="tn">Note (optional)</label><textarea id="tn" className="textarea" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={state.busy || !target}>{state.busy ? 'Sending…' : 'Request change'}</button></div>
        </form>
      )}
      {(state.done || !isOwner) && <div className="modal-actions"><button className="btn" onClick={onClose}>Close</button></div>}
    </Modal>
  );
}
