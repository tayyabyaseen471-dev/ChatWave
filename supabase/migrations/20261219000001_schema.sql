-- ChatWave — 0001 schema: tables, constraints, indexes, updated_at triggers.
-- SRS refs: §6.1 data model, §6.2 constraints, FR-07, FR-10, FR-15, FR-18, FR-23, BR-01.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  avatar_url   text check (avatar_url is null or char_length(avatar_url) <= 500),
  status       text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Platform operators are provisioned ONLY with SQL / the backend script (never via public sign-up).
create table public.platform_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- plans
create table public.plans (
  id             text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  name           text not null,
  description    text not null default '',
  price_label    text not null default '',          -- display only; final pricing is TBD-03
  max_members    integer not null check (max_members > 0),
  max_storage_mb integer not null default 0 check (max_storage_mb >= 0),
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

-- -------------------------------------------------------------- workspaces
create table public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  owner_id   uuid not null references public.profiles (id) on delete restrict,
  status     text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at  timestamptz
);
create index workspaces_owner_idx on public.workspaces (owner_id);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         text not null check (role in ('owner', 'admin', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);
create unique index workspace_members_one_owner on public.workspace_members (workspace_id) where role = 'owner';

create table public.workspace_invitations (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  invited_email text not null check (invited_email = lower(invited_email) and invited_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role          text not null default 'member' check (role in ('admin', 'member')),
  status        text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at    timestamptz not null default (now() + interval '7 days'),
  invited_by    uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  responded_at  timestamptz
);
create unique index workspace_invitations_one_pending on public.workspace_invitations (workspace_id, invited_email) where status = 'pending';
create index workspace_invitations_email_idx on public.workspace_invitations (invited_email) where status = 'pending';

-- ----------------------------------------------------------- conversations
create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  type            text not null check (type in ('direct', 'group')),
  title           text,
  direct_key      text,                 -- canonical "<lowerUserId>:<higherUserId>" for FR-15
  is_default      boolean not null default false,
  created_by      uuid not null references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  last_message_at timestamptz,
  constraint conversations_shape check (
    (type = 'direct' and direct_key is not null and title is null) or
    (type = 'group' and direct_key is null and char_length(btrim(title)) between 1 and 80)
  )
);
create unique index conversations_direct_unique on public.conversations (workspace_id, direct_key) where type = 'direct';
create index conversations_ws_activity_idx on public.conversations (workspace_id, last_message_at desc nulls last);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  role            text not null default 'member' check (role in ('admin', 'member')),
  joined_at       timestamptz not null default now(),
  last_read_at    timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

-- ---------------------------------------------------------------- messages
create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete restrict,
  body            text not null default '',
  client_id       uuid not null default gen_random_uuid(),   -- idempotency key for safe retry (FR-26)
  created_at      timestamptz not null default now(),         -- server generated, UTC (FR-23)
  updated_at      timestamptz not null default now(),
  edited_at       timestamptz,
  deleted_at      timestamptz,
  constraint messages_body_rule check (deleted_at is not null or char_length(btrim(body)) between 1 and 4000),
  constraint messages_idempotency unique (conversation_id, sender_id, client_id)
);
create index messages_history_idx on public.messages (conversation_id, created_at desc, id desc);

-- ---------------------------------------------------- SaaS: plans & usage
create table public.subscriptions (
  workspace_id         uuid primary key references public.workspaces (id) on delete cascade,
  plan_id              text not null references public.plans (id),
  status               text not null default 'active' check (status in ('trialing', 'active', 'past_due', 'canceled')),
  provider             text,
  provider_ref         text,
  current_period_end   timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.usage_records (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  metric       text not null check (metric in ('members', 'storage_mb')),
  value        bigint not null default 0 check (value >= 0),
  recorded_at  timestamptz not null default now(),
  primary key (workspace_id, metric)
);

-- ------------------------------------------------- operations / support
create table public.audit_events (
  id           bigint generated always as identity primary key,
  workspace_id uuid references public.workspaces (id) on delete set null,
  actor_id     uuid,                       -- no FK: audit history must survive account removal
  event_type   text not null,
  target_type  text,
  target_id    text,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_events_created_idx on public.audit_events (created_at desc);
create index audit_events_ws_idx on public.audit_events (workspace_id, created_at desc);

create table public.support_requests (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete set null,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  category     text not null default 'support' check (category in ('support', 'abuse', 'plan_change', 'data_request')),
  subject      text not null check (char_length(btrim(subject)) between 1 and 120),
  body         text not null check (char_length(btrim(body)) between 1 and 4000),
  status       text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create index support_requests_status_idx on public.support_requests (status, created_at desc);
create index support_requests_user_idx on public.support_requests (user_id);

-- ------------------------------------------------------ updated_at trigger
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger workspaces_updated before update on public.workspaces for each row execute function public.set_updated_at();
create trigger conversations_updated before update on public.conversations for each row execute function public.set_updated_at();
create trigger subscriptions_updated before update on public.subscriptions for each row execute function public.set_updated_at();
create trigger support_requests_updated before update on public.support_requests for each row execute function public.set_updated_at();
