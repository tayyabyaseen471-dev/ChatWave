// Usage: npm run admin:create --prefix backend -- operator@example.com
// Provisions a platform operator. The account must already exist (register normally first).
import { admin } from './_admin.js';

const email = (process.argv[2] || '').toLowerCase();
if (!email) { console.error('Usage: npm run admin:create -- <email>'); process.exit(1); }

const db = admin();
const { data: list, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (error) throw error;
const user = list.users.find((u) => u.email === email);
if (!user) { console.error(`No Supabase user with e-mail ${email}. Register in the app first.`); process.exit(1); }

const { error: insErr } = await db.from('platform_admins').upsert({ user_id: user.id }, { onConflict: 'user_id' });
if (insErr) throw insErr;
await db.rpc('log_audit', { p_ws: null, p_actor: null, p_type: 'platform_admin.provisioned', p_target_type: 'user', p_target: user.id, p_meta: { via: 'script' } });
console.log(`OK: ${email} is now a platform administrator. Open http://localhost:5173/platform`);
