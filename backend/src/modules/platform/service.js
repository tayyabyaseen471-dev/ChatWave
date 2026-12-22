import { adminClient } from '../../config/supabase.js';
import { HttpError, fromDb } from '../../utils/httpError.js';
import { getSamples } from '../health/service.js';

const must = ({ data, error, count }) => {
  if (error) throw fromDb(error);
  return { data, count };
};

async function audit(actorId, type, workspaceId, targetType, target, meta) {
  await adminClient.rpc('log_audit', { p_ws: workspaceId ?? null, p_actor: actorId, p_type: type, p_target_type: targetType, p_target: target, p_meta: meta ?? {} });
}

export async function overview() {
  const [ws, users, open] = await Promise.all([
    adminClient.from('workspaces').select('id', { head: true, count: 'exact' }).eq('status', 'active'),
    adminClient.from('profiles').select('id', { head: true, count: 'exact' }).eq('status', 'active'),
    adminClient.from('support_requests').select('id', { head: true, count: 'exact' }).neq('status', 'resolved'),
  ]);
  const counts = [ws, users, open].map((r) => must(r).count ?? 0);
  const samples = getSamples();
  const last = samples.at(-1);
  const health = !last ? 'unknown' : last.database.ok && last.auth.ok ? 'healthy' : 'degraded';
  const recent = must(await adminClient.from('audit_events').select('id,event_type,target_type,created_at,workspace_id').order('created_at', { ascending: false }).limit(6)).data;
  return { activeWorkspaces: counts[0], activeUsers: counts[1], openSupportRequests: counts[2], health, samples, recentAudit: recent };
}

export async function listCustomers() {
  const { data } = must(await adminClient
    .from('workspaces')
    .select('id,name,slug,status,created_at,owner:profiles!workspaces_owner_id_fkey(display_name,email),subscriptions(plan_id,status),usage_records(metric,value)')
    .order('created_at', { ascending: false })
    .limit(200));
  return data.map((w) => {
    const sub = Array.isArray(w.subscriptions) ? w.subscriptions[0] : w.subscriptions;
    return {
      id: w.id, name: w.name, slug: w.slug, status: w.status, createdAt: w.created_at,
      ownerName: w.owner?.display_name ?? null, ownerEmail: w.owner?.email ?? null,
      planId: sub?.plan_id ?? null, subscriptionStatus: sub?.status ?? null,
      members: w.usage_records?.find((u) => u.metric === 'members')?.value ?? 0,
    };
  });
}

export async function updateCustomer(actorId, workspaceId, { status, planId }) {
  const { data: ws } = must(await adminClient.from('workspaces').select('id,status').eq('id', workspaceId).maybeSingle());
  if (!ws) throw new HttpError(404, 'not_found', 'Workspace not found.');

  if (status && status !== ws.status) {
    if (ws.status === 'closed') throw new HttpError(409, 'workspace_closed', 'Closed workspaces cannot be reopened here.');
    must(await adminClient.from('workspaces').update({ status }).eq('id', workspaceId));
    await audit(actorId, 'workspace.status_changed', workspaceId, 'workspace', workspaceId, { from: ws.status, to: status });
  }
  if (planId) {
    const { data: plan } = must(await adminClient.from('plans').select('id').eq('id', planId).eq('is_active', true).maybeSingle());
    if (!plan) throw new HttpError(400, 'unknown_plan', 'Unknown plan.');
    const { data: prev } = must(await adminClient.from('subscriptions').select('plan_id').eq('workspace_id', workspaceId).maybeSingle());
    must(await adminClient.from('subscriptions').upsert({ workspace_id: workspaceId, plan_id: planId, status: 'active' }, { onConflict: 'workspace_id' }));
    await audit(actorId, 'subscription.plan_changed', workspaceId, 'subscription', workspaceId, { from: prev?.plan_id ?? null, to: planId, source: 'platform_operator' });
  }
}

export async function listAudit({ limit, workspaceId, eventType }) {
  let q = adminClient.from('audit_events').select('id,workspace_id,actor_id,event_type,target_type,target_id,metadata,created_at').order('created_at', { ascending: false }).limit(limit);
  if (workspaceId) q = q.eq('workspace_id', workspaceId);
  if (eventType) q = q.eq('event_type', eventType);
  return must(await q).data;
}

export async function listSupport({ status }) {
  let q = adminClient.from('support_requests')
    .select('id,category,subject,body,status,created_at,workspace_id,workspaces(name),requester:profiles!support_requests_user_id_fkey(display_name,email)')
    .order('created_at', { ascending: false }).limit(200);
  if (status) q = q.eq('status', status);
  return must(await q).data;
}

export async function updateSupport(actorId, id, status) {
  const patch = { status, resolved_at: status === 'resolved' ? new Date().toISOString() : null };
  const { data } = must(await adminClient.from('support_requests').update(patch).eq('id', id).select('id,workspace_id').maybeSingle());
  if (!data) throw new HttpError(404, 'not_found', 'Support request not found.');
  await audit(actorId, 'support.status_changed', data.workspace_id, 'support_request', id, { status });
}
