-- ChatWave development seed (safe: only reference data, no destructive statements).
-- Plans are already inserted by migration 20261219000003. Demo users/workspace/messages are created with
--   npm run seed:dev --prefix backend
-- because Supabase Auth users must be created through the Auth API, not by raw SQL.
insert into public.plans (id, name, description, price_label, max_members, max_storage_mb, sort_order) values
  ('free', 'Free', 'For small teams getting started', '$0', 5, 1024, 1)
on conflict (id) do nothing;
