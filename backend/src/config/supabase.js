import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

const base = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

/** Service-role client. Bypasses RLS: use ONLY after explicit server-side authorization checks. */
export const adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY || 'missing-service-key', base);

/** Client acting AS the verified user (anon key + the user's JWT) so PostgreSQL RLS keeps applying. */
export function userClient(accessToken) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY || 'missing-anon-key', {
    ...base,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
