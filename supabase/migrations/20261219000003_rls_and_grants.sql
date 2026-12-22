
-- ChatWave — 0003 Row Level Security, least-privilege grants, Realtime authorization, reference data.
-- SRS refs: SEC-01..07, SEC-12, FR-12, FR-20, FR-35, FR-40, FR-46, BR-03, BR-04.

-- ------------------------------------------------------------ lock down defaults
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- ------------------------------------------------------------------ enable RLS
alter table public.profiles              enable row level security;
alter table public.platform_admins       enable row level security;
alter table public.plans                 enable row level security;
alter table public.workspaces            enable row level security;
alter table public.workspace_members     enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.conversations         enable row level security;
alter table public.conversation_members  enable row level security;
alter table public.messages              enable row level security;
alter table public.subscriptions          enable row level security;
alter table public.usage_records          enable row level security;
alter table public.audit_events           enable row level security;
alter table public.support_requests       enable row level security;

-- ------------------------------------------------------------ table grants
grant select on public.plans to anon, authenticated;

grant select on public.profiles, public.workspaces, public.workspace_members, public.workspace_invitations,
                public.conversations, public.conversation_members, public.messages,
                public.subscriptions, public.usage_records, public.audit_events, public.support_requests
  to authenticated;

grant update (display_name, avatar_url) on public.profiles to authenticated;
grant update (name) on public.workspaces to authenticated;
grant update (title) on public.conversations to authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;
grant insert (conversation_id, sender_id, body, client_id) on public.messages to authenticated;
grant insert (workspace_id, user_id, category, subject, body) on public.support_requests to authenticated;

-- ------------------------------------------------------------ RPC execute grants
grant execute on function
  public.is_active_user(), public.is_platform_admin(), public.is_ws_member(uuid), public.ws_role(uuid),
  public.is_ws_admin(uuid), public.is_ws_owner(uuid), public.ws_is_open(uuid), public.is_conv_member(uuid),
  public.is_conv_admin(uuid), public.can_post(uuid), public.shares_workspace(uuid)
  to authenticated;

grant execute on function
  public.create_workspace(text, text), public.create_invitation(uuid, text, text), public.revoke_invitation(uuid),
  public.my_pending_invitations(), public.accept_invitation(uuid), public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, text), public.leave_workspace(uuid),
  public.create_direct_conversation(uuid, uuid), public.create_group(uuid, text, uuid[]),
  public.add_conversation_member(uuid, uuid), public.remove_conversation_member(uuid, uuid),
  public.edit_message(uuid, text), public.delete_message(uuid), public.list_conversations(uuid),
  public.mark_read(uuid)
  to authenticated;

grant execute on function public.log_audit(uuid, uuid, text, text, text, jsonb) to service_role;

-- ---------------------------------------------------------------------- policies

-- plans
create policy plans_read on public.plans for select to anon, authenticated using (is_active);

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_workspace(id));

create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid() and status = 'active') with check (id = auth.uid());

-- workspaces / membership
create policy workspaces_select on public.workspaces for select to authenticated
  using (public.is_ws_member(id));

create policy workspaces_update on public.workspaces for update to authenticated
  using (public.is_ws_admin(id) and status = 'active') with check (public.is_ws_admin(id));

create policy workspace_members_select on public.workspace_members for select to authenticated
  using (public.is_ws_member(workspace_id));

create policy invitations_select on public.workspace_invitations for select to authenticated
  using (public.is_ws_admin(workspace_id));

-- conversations
create policy conversations_select on public.conversations for select to authenticated
  using (public.is_conv_member(id));

create policy conversations_update_title on public.conversations for update to authenticated
  using (type = 'group' and public.is_conv_admin(id))
  with check (type = 'group' and public.is_conv_admin(id));

create policy conv_members_select on public.conversation_members for select to authenticated
  using (public.is_conv_member(conversation_id));

create policy conv_members_update_own_read on public.conversation_members for update to authenticated
  using (user_id = auth.uid() and public.is_conv_member(conversation_id))
  with check (user_id = auth.uid());

-- messages
create policy messages_select on public.messages for select to authenticated
  using (public.is_conv_member(conversation_id));

create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.can_post(conversation_id));

-- SaaS data
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (public.is_ws_member(workspace_id));

create policy usage_select on public.usage_records for select to authenticated
  using (public.is_ws_member(workspace_id));

-- audit
create policy audit_select_owner on public.audit_events for select to authenticated
  using (workspace_id is not null and public.is_ws_owner(workspace_id));

-- support
create policy support_select_own on public.support_requests for select to authenticated
  using (user_id = auth.uid());

create policy support_insert_own on public.support_requests for insert to authenticated
  with check (user_id = auth.uid() and (workspace_id is null or public.is_ws_member(workspace_id)));

-- ------------------------------------------------------- Realtime authorization
create function public.realtime_topic_allowed(p_topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_topic like 'conv:%' then
    return public.is_conv_member(substr(p_topic, 6)::uuid);
  elsif p_topic like 'ws:%' then
    return public.is_ws_member(substr(p_topic, 4)::uuid);
  end if;
  return false;
exception when others then
  return false;
end $$;

grant execute on function public.realtime_topic_allowed(text) to authenticated;

-- ------------------------------------------------- reference data: plans
-- Limits and prices are ILLUSTRATIVE until the product owner approves them.
insert into public.plans (id, name, description, price_label, max_members, max_storage_mb, sort_order) values
  ('free',     'Free',     'For small teams getting started',        '$0',         5,   1024,  1),
  ('pro',      'Pro',      'For growing teams and collaboration',    'To confirm', 25,  10240, 2),
  ('business', 'Business', 'Advanced controls and support',          'Custom',     500, 102400, 3)
on conflict (id) do nothing;
