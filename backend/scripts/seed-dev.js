// DEVELOPMENT DATA ONLY. Creates demo users, one workspace and a few messages through the real Auth + RLS paths.
// Safe to re-run: existing users are reused and nothing is deleted.
import { admin, ensureUser, signInAs } from './_admin.js';

const PASSWORD = 'ChatWave-Demo-1!';
const people = [
  { email: 'ali@acme.test', name: 'Ali Hassan' },
  { email: 'sarah@acme.test', name: 'Sarah Jenkins' },
  { email: 'michael@acme.test', name: 'Michael Kim' },
];

const root = admin();
for (const p of people) await ensureUser(root, p.email, PASSWORD, p.name);

const ali = await signInAs('ali@acme.test', PASSWORD);
let { data: existing } = await ali.client.from('workspaces').select('id').eq('slug', 'acme-demo').maybeSingle();
let wsId = existing?.id;
if (!wsId) {
  const { data, error } = await ali.client.rpc('create_workspace', { p_name: 'Acme Corp (demo)', p_slug: 'acme-demo' });
  if (error) throw error;
  wsId = data;
  for (const p of people.slice(1)) {
    const { error: e } = await ali.client.rpc('create_invitation', { p_workspace: wsId, p_email: p.email, p_role: p.email.startsWith('sarah') ? 'admin' : 'member' });
    if (e) throw e;
    const u = await signInAs(p.email, PASSWORD);
    const { data: inv } = await u.client.rpc('my_pending_invitations');
    const { error: ae } = await u.client.rpc('accept_invitation', { p_invitation: inv[0].id });
    if (ae) throw ae;
  }
}

const { data: convs } = await ali.client.rpc('list_conversations', { p_workspace: wsId });
const general = convs.find((c) => c.is_default);
const { count } = await ali.client.from('messages').select('id', { count: 'exact', head: true }).eq('conversation_id', general.id);
if (!count) {
  const sarah = await signInAs('sarah@acme.test', PASSWORD);
  const michael = await signInAs('michael@acme.test', PASSWORD);
  const say = async (who, body) => {
    const { error } = await who.client.from('messages').insert({ conversation_id: general.id, sender_id: who.user.id, body });
    if (error) throw error;
  };
  await say(sarah, 'Has the SRS document been finalized for review?');
  await say(ali, 'Yes, Version 1.0 is ready. I will share the diagrams shortly.');
  await say(michael, 'Great! Looking forward to reviewing it.');
}
console.log(`Seed complete. Sign in with ali@acme.test / sarah@acme.test / michael@acme.test, password: ${PASSWORD}`);
console.log('These are DEVELOPMENT accounts. Never create them in a production project.');
