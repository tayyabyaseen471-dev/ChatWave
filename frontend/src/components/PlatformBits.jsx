export function PageState({ loading, error, onRetry, children }) {
  if (loading) return <div className="empty"><span className="spinner" /></div>;
  if (error) return <div className="alert alert-error" role="alert">{error} {onRetry && <button className="btn-link" onClick={onRetry}>Retry</button>}</div>;
  return children;
}

export function HealthBars({ samples }) {
  if (!samples?.length) return <div className="empty">No samples yet. The backend records one every 30 seconds.</div>;
  const max = Math.max(...samples.map((s) => s.database.ms), 50);
  return (
    <div className="bars" role="img" aria-label="Recent database response times">
      {samples.map((s) => {
        const ok = s.database.ok && s.auth.ok;
        return <i key={s.time} className={ok ? '' : 'bad'} style={{ height: `${Math.max(14, Math.round((s.database.ms / max) * 200))}px` }} title={`${new Date(s.time).toLocaleTimeString()} · database ${s.database.ms} ms · auth ${s.auth.ms} ms${ok ? '' : ' · FAILED'}`} />;
      })}
    </div>
  );
}

export const EVENT_LABEL = {
  'workspace.created': 'Workspace created', 'workspace.closed': 'Workspace closed', 'workspace.status_changed': 'Workspace status changed',
  'member.role_changed': 'Member role updated', 'member.removed': 'Member removed', 'member.left': 'Member left',
  'invitation.created': 'Invitation created', 'invitation.accepted': 'Invitation accepted', 'invitation.revoked': 'Invitation revoked',
  'subscription.plan_changed': 'Subscription changed', 'support.status_changed': 'Support request updated',
  'account.deleted': 'Account deleted', 'platform_admin.provisioned': 'Platform admin provisioned',
};
