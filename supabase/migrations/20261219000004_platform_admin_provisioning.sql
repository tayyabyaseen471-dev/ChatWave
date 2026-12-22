-- ChatWave — 0004 documentation migration for secure platform-administrator provisioning.
-- Platform administrators are never created through public sign-up. After the operator has registered a normal
-- account, run this ONCE in the Supabase SQL editor (replace the e-mail), or use `npm run admin:create --prefix backend`:
--
--   insert into public.platform_admins (user_id)
--   select id from auth.users where email = 'operator@example.com'
--   on conflict do nothing;
--
-- No client role has any privilege on public.platform_admins; the Express backend checks it with the service role.
comment on table public.platform_admins is 'Platform operators. Provision with SQL or backend script only; no client access.';
