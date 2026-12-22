import { adminClient, userClient } from '../config/supabase.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

/**
 * Verifies the Supabase access token server-side (never trusts frontend-supplied identity),
 * blocks suspended/deleted accounts (FR-05) and attaches a user-scoped DB client so RLS applies.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'unauthenticated', 'Sign in to continue.');

  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, 'invalid_token', 'Your session is invalid or has expired.');

  const { data: profile, error: pErr } = await adminClient.from('profiles').select('id,status,display_name,email').eq('id', data.user.id).maybeSingle();
  if (pErr) throw new HttpError(500, 'database_error', 'Something went wrong. Please try again.');
  if (!profile || profile.status !== 'active') throw new HttpError(403, 'account_inactive', 'This account is not active.');

  req.auth = { user: data.user, profile, token };
  req.db = userClient(token);
  next();
});

export const requirePlatformAdmin = asyncHandler(async (req, _res, next) => {
  const { data, error } = await adminClient.from('platform_admins').select('user_id').eq('user_id', req.auth.user.id).maybeSingle();
  if (error) throw new HttpError(500, 'database_error', 'Something went wrong. Please try again.');
  if (!data) throw new HttpError(403, 'forbidden', 'Platform administrator access required.');
  next();
});
