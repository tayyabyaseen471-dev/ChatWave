import { adminClient } from '../../config/supabase.js';
import { HttpError, fromDb } from '../../utils/httpError.js';

export async function exportData(db, auth) {
  const uid = auth.user.id;
  const [profile, memberships, messages] = await Promise.all([
    db.from('profiles').select('id,email,display_name,avatar_url,created_at').eq('id', uid).maybeSingle(),
    db.from('workspace_members').select('workspace_id,role,joined_at,workspaces(name,slug)').eq('user_id', uid),
    db.from('messages').select('id,conversation_id,body,created_at,edited_at,deleted_at').eq('sender_id', uid).order('created_at', { ascending: true }).limit(10000),
  ]);
  for (const r of [profile, memberships, messages]) if (r.error) throw fromDb(r.error);
  return { exportedAt: new Date().toISOString(), profile: profile.data, workspaces: memberships.data, messages: messages.data };
}

export async function deleteAccount(auth) {
  const uid = auth.user.id;
  const { data: owned, error } = await adminClient.from('workspace_members').select('workspace_id,workspaces!inner(status)').eq('user_id', uid).eq('role', 'owner').neq('workspaces.status', 'closed');
  if (error) throw fromDb(error);
  if (owned?.length) throw new HttpError(409, 'owns_workspaces', 'Close the workspaces you own before deleting your account.');

  // BR-09: revoke access held through memberships. Authored messages are retained under "Deleted user" (retention policy TBD-07).
  await adminClient.from('conversation_members').delete().eq('user_id', uid);
  await adminClient.from('workspace_members').delete().eq('user_id', uid);
  await adminClient.from('profiles').update({ status: 'deleted', display_name: 'Deleted user', email: null, avatar_url: null }).eq('id', uid);
  const { error: banErr } = await adminClient.auth.admin.updateUserById(uid, { ban_duration: '876000h' });
  if (banErr) throw new HttpError(500, 'account_lock_failed', 'Account could not be locked. Contact support.');
  await adminClient.rpc('log_audit', { p_ws: null, p_actor: uid, p_type: 'account.deleted', p_target_type: 'user', p_target: uid, p_meta: {} });
}
