// Live multi-user authorization check against YOUR Supabase project (SEC-12).
// Creates throw-away users (rls-*@chatwave.test) and a throw-away workspace, tries forbidden operations with real JWTs,
// and prints PASS/FAIL per case. Exit code 1 if any case fails.
import { admin, ensureUser, signInAs } from './_admin.js';

const PASSWORD = 'Rls-Check-1!aA';
const stamp = Date.now().toString(36);
const mk = (n) => ({ email: `rls-${n}-${stamp}@chatwave.test`, name: `RLS ${n}` });
const users = { owner: mk('owner'), admin: mk('admin'), member: mk('member'), outsider: mk('outsider'), other: mk('other') };

const root = admin();
for (const u of Object.values(users)) await ensureUser(root, u.email, PASSWORD, u.name);
const s = {};
for (const [k, u] of Object.entries(users)) s[k] = await signInAs(u.email, PASSWORD);

let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  -> ${detail}`}`); if (!ok) failed++; };
const denied = (r) => Boolean(r.error) || (Array.isArray(r.data) && r.data.length === 0) || r.data === null;

const { data: ws, error: wsErr } = await s.owner.client.rpc('create_workspace', { p_name: 'RLS Check', p_slug: `rls-${stamp}` });
if (wsErr) throw wsErr;
const invite = async (who, role) => {
  const { error } = await s.owner.client.rpc('create_invitation', { p_workspace: ws, p_email: users[who].email, p_role: role });
  if (error) throw error;
  const { data } = await s[who].client.rpc('my_pending_invitations');
  const { error: e2 } = await s[who].client.rpc('accept_invitation', { p_invitation: data[0].id });
  if (e2) throw e2;
};
await invite('admin', 'admin');
await invite('member', 'member');

const { data: convs } = await s.owner.client.rpc('list_conversations', { p_workspace: ws });
const general = convs.find((c) => c.is_default).id;

// A private group that only owner + member belong to (admin is deliberately NOT in it: BR-04)
const { data: priv, error: pe } = await s.owner.client.rpc('create_group', { p_workspace: ws, p_title: 'private', p_members: [(await s.member.client.auth.getUser()).data.user.id] });
if (pe) throw pe;
await s.owner.client.from('messages').insert({ conversation_id: priv, sender_id: s.owner.user.id, body: 'secret' });

// ---- tenant isolation
check('outsider cannot read workspace', denied(await s.outsider.client.from('workspaces').select('*').eq('id', ws)));
check('outsider cannot list workspace members', denied(await s.outsider.client.from('workspace_members').select('*').eq('workspace_id', ws)));
check('outsider cannot read conversations', denied(await s.outsider.client.from('conversations').select('*').eq('workspace_id', ws)));
check('outsider cannot read messages', denied(await s.outsider.client.from('messages').select('*').eq('conversation_id', general)));
check('outsider cannot post a message', Boolean((await s.outsider.client.from('messages').insert({ conversation_id: general, sender_id: s.outsider.user.id, body: 'x' })).error));
check('outsider cannot see other users profile', denied(await s.outsider.client.from('profiles').select('*').eq('id', s.owner.user.id)));

// ---- conversation privacy (BR-03 / BR-04)
check('workspace admin cannot read private group messages', denied(await s.admin.client.from('messages').select('*').eq('conversation_id', priv)));
check('workspace owner-level member can read own private group', !denied(await s.member.client.from('messages').select('*').eq('conversation_id', priv)));
check('admin cannot post into private group', Boolean((await s.admin.client.from('messages').insert({ conversation_id: priv, sender_id: s.admin.user.id, body: 'x' })).error));
check('member cannot spoof sender_id', Boolean((await s.member.client.from('messages').insert({ conversation_id: general, sender_id: s.owner.user.id, body: 'spoof' })).error));

// ---- privileged data
check('member cannot update subscription', denied(await s.member.client.from('subscriptions').update({ plan_id: 'business' }).eq('workspace_id', ws).select()));
check('owner cannot update subscription directly (backend/operator only)', denied(await s.owner.client.from('subscriptions').update({ plan_id: 'business' }).eq('workspace_id', ws).select()));
check('member cannot change own role', denied(await s.member.client.from('workspace_members').update({ role: 'owner' }).eq('workspace_id', ws).eq('user_id', s.member.user.id).select()));
check('member cannot insert membership', Boolean((await s.member.client.from('workspace_members').insert({ workspace_id: ws, user_id: s.outsider.user.id, role: 'member' })).error));
check('member cannot invite', Boolean((await s.member.client.rpc('create_invitation', { p_workspace: ws, p_email: 'x@y.co', p_role: 'member' })).error));
check('admin cannot grant admin role', Boolean((await s.admin.client.rpc('create_invitation', { p_workspace: ws, p_email: 'x@y.co', p_role: 'admin' })).error));
check('admin cannot change roles (owner only)', Boolean((await s.admin.client.rpc('set_member_role', { p_workspace: ws, p_user: s.member.user.id, p_role: 'admin' })).error));
check('admin cannot remove owner', Boolean((await s.admin.client.rpc('remove_member', { p_workspace: ws, p_user: s.owner.user.id })).error));
check('user cannot set own profile status', denied(await s.member.client.from('profiles').update({ status: 'suspended' }).eq('id', s.member.user.id).select()) || Boolean((await s.member.client.from('profiles').update({ status: 'suspended' }).eq('id', s.member.user.id)).error));
check('nobody can read platform_admins', denied(await s.owner.client.from('platform_admins').select('*')));
check('member cannot read audit events', denied(await s.member.client.from('audit_events').select('*').eq('workspace_id', ws)));
check('owner can read workspace audit events', !denied(await s.owner.client.from('audit_events').select('*').eq('workspace_id', ws)));
check('member cannot edit another user message', Boolean((await s.member.client.rpc('edit_message', { p_message: (await s.owner.client.from('messages').select('id').eq('conversation_id', priv).limit(1)).data[0].id, p_body: 'hacked' })).error));
check('anon cannot read messages', denied(await (await import('./_admin.js')).anon().from('messages').select('*')));

// ---- removal revokes access (BR-09)
await s.owner.client.rpc('remove_member', { p_workspace: ws, p_user: s.member.user.id });
check('removed member loses message access', denied(await s.member.client.from('messages').select('*').eq('conversation_id', priv)));

// ---- idempotent retry (FR-26)
const cid = crypto.randomUUID();
const first = await s.owner.client.from('messages').insert({ conversation_id: general, sender_id: s.owner.user.id, body: 'once', client_id: cid });
const again = await s.owner.client.from('messages').insert({ conversation_id: general, sender_id: s.owner.user.id, body: 'once', client_id: cid });
check('duplicate client_id is rejected (no duplicate message)', !first.error && again.error?.code === '23505');

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
console.log('Test data left behind: users rls-*@chatwave.test and workspace "RLS Check" (safe to delete in the Supabase dashboard).');
process.exit(failed ? 1 : 0);
