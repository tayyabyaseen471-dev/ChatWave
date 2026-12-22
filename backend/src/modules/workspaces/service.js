import { adminClient } from '../../config/supabase.js';
import { env, allowedOrigins } from '../../config/env.js';
import { HttpError, fromDb } from '../../utils/httpError.js';
import { logger } from '../../utils/logger.js';

export async function createInvitation(db, auth, workspaceId, { email, role }) {
  // Runs as the user: the SQL function verifies owner/admin role, plan limit and workspace state.
  const { data: id, error } = await db.rpc('create_invitation', { p_workspace: workspaceId, p_email: email, p_role: role });
  if (error) throw fromDb(error);

  let emailSent = false;
  if (env.SEND_INVITE_EMAILS) {
    // Optional: let Supabase Auth e-mail the invitee (TBD-09 e-mail provider). Failure never blocks the invitation.
    const { error: mailError } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo: `${allowedOrigins[0]}/reset-password` });
    emailSent = !mailError;
    if (mailError) logger.warn('invite_email_skipped', { reason: mailError.code || 'unknown' });
  }
  return { id, email, role, emailSent };
}

export async function revokeInvitation(db, invitationId) {
  const { error } = await db.rpc('revoke_invitation', { p_invitation: invitationId });
  if (error) throw fromDb(error);
}

export async function closeWorkspace(db, auth, workspaceId, confirmName) {
  const { data: ws, error } = await db.from('workspaces').select('id,name,status,owner_id').eq('id', workspaceId).maybeSingle();
  if (error) throw fromDb(error);
  if (!ws) throw new HttpError(404, 'not_found', 'Workspace not found.');
  if (ws.owner_id !== auth.user.id) throw new HttpError(403, 'forbidden', 'Only the workspace owner can close it.');
  if (ws.status === 'closed') throw new HttpError(409, 'already_closed', 'This workspace is already closed.');
  if (ws.name !== confirmName) throw new HttpError(400, 'confirmation_mismatch', 'The confirmation text does not match the workspace name.');

  // Ownership verified above; the status change itself is a trusted server operation.
  const { error: upErr } = await adminClient.from('workspaces').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('id', workspaceId);
  if (upErr) throw fromDb(upErr);
  await adminClient.rpc('log_audit', { p_ws: workspaceId, p_actor: auth.user.id, p_type: 'workspace.closed', p_target_type: 'workspace', p_target: workspaceId, p_meta: {} });
}
