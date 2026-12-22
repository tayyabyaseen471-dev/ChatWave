import { createClient } from '@supabase/supabase-js';

export function need(name) {
  const v = process.env[name];
  if (!v) { console.error(`Missing ${name} in backend/.env`); process.exit(1); }
  return v;
}
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = () => createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), opts);
export const anon = () => createClient(need('SUPABASE_URL'), need('SUPABASE_ANON_KEY'), opts);

export async function ensureUser(client, email, password, displayName) {
  const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: displayName } });
  if (!error) return data.user;
  if (/already|exists|registered/i.test(error.message)) {
    const { data: list } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const found = list?.users?.find((u) => u.email === email);
    if (found) return found;
  }
  throw error;
}

export async function signInAs(email, password) {
  const c = anon();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { client: c, user: data.user };
}
