-- ChatWave — 0002 helper functions, triggers and RPCs.
-- All SECURITY DEFINER functions: pinned search_path = '', fully schema-qualified, explicit authorization checks.

-- ============================================================ auth helpers
create function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active');
$$;

create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.platform_admins a where a.user_id = auth.uid());
$$;

create function public.is_ws_member(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1 from public.workspace_members m where m.workspace_id = p_ws and m.user_id = auth.uid());
$$;

create function public.ws_role(p_ws uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.workspace_members m
  where m.workspace_id = p_ws and m.user_id = auth.uid() and public.is_active_user();
$$;

create function public.is_ws_admin(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.ws_role(p_ws) in ('owner', 'admin'), false);
$$;

create function public.is_ws_owner(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.ws_role(p_ws) = 'owner', false);
$$;

create function public.ws_is_open(p_ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_ws and w.status = 'active');
$$;

-- Conversation access needs BOTH conversation membership and current workspace membership (BR-02, BR-03, BR-09).
create function public.is_conv_member(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1
    from public.conversation_members cm
    join public.conversations c on c.id = cm.conversation_id
    join public.workspace_members wm on wm.workspace_id = c.workspace_id and wm.user_id = cm.user_id
    where cm.conversation_id = p_conv and cm.user_id = auth.uid());
$$;

create function public.is_conv_admin(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_conv_member(p_conv) and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conv and cm.user_id = auth.uid() and cm.role = 'admin');
$$;

create function public.can_post(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_conv_member(p_conv) and exists (
    select 1 from public.conversations c join public.workspaces w on w.id = c.workspace_id
    where c.id = p_conv and w.status = 'active');
$$;

create function public.shares_workspace(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = auth.uid() and b.user_id = p_user);
$$;

-- Audit logging: internal only (execute revoked from client roles in 0003).
create function public.log_audit(p_ws uuid, p_actor uuid, p_type text, p_target_type text, p_target text, p_meta jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_events (workspace_id, actor_id, event_type, target_type, target_id, metadata)
  values (p_ws, p_actor, p_type, p_target_type, p_target, coalesce(p_meta, '{}'::jsonb));
$$;

-- ================================================================ triggers
-- New auth user -> profile (identity reference = auth.users.id; no passwords stored).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', '')), '');
  if v_name is null then v_name := split_part(coalesce(new.email, 'user'), '@', 1); end if;
  if char_length(v_name) = 0 then v_name := 'User'; end if;
  insert into public.profiles (id, email, display_name)
  values (new.id, lower(new.email), left(v_name, 80))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id and email is distinct from lower(new.email);
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- BR-08: plan limits enforced in the database, not only in the UI.
create function public.enforce_member_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer; v_count integer;
begin
  select p.max_members into v_max
  from public.subscriptions s join public.plans p on p.id = s.plan_id
  where s.workspace_id = new.workspace_id;
  if v_max is null then return new; end if;
  select count(*) into v_count from public.workspace_members where workspace_id = new.workspace_id;
  if v_count >= v_max then raise exception 'plan_member_limit_reached'; end if;
  return new;
end $$;

create trigger workspace_members_limit before insert on public.workspace_members
  for each row execute function public.enforce_member_limit();

create function public.refresh_member_usage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid := coalesce(new.workspace_id, old.workspace_id);
begin
  if exists (select 1 from public.workspaces where id = v_ws) then
    insert into public.usage_records (workspace_id, metric, value)
    values (v_ws, 'members', (select count(*) from public.workspace_members where workspace_id = v_ws))
    on conflict (workspace_id, metric) do update set value = excluded.value, recorded_at = now();
  end if;
  return null;
end $$;

create trigger workspace_members_usage after insert or delete on public.workspace_members
  for each row execute function public.refresh_member_usage();

create function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return null;
end $$;

create trigger messages_touch_conversation after insert on public.messages
  for each row execute function public.touch_conversation();

-- ================================================================== RPCs
create function public.create_workspace(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_ws uuid; v_conv uuid; v_slug text := lower(btrim(p_slug)); v_name text := btrim(p_name);
begin
  if v_uid is null or not public.is_active_user() then raise exception 'forbidden'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 80 then raise exception 'invalid_name'; end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then raise exception 'invalid_slug'; end if;

  insert into public.workspaces (slug, name, owner_id) values (v_slug, v_name, v_uid) returning id into v_ws;
  insert into public.subscriptions (workspace_id, plan_id, status) values (v_ws, 'free', 'active');
  insert into public.workspace_members (workspace_id, user_id, role) values (v_ws, v_uid, 'owner');
  insert into public.conversations (workspace_id, type, title, is_default, created_by)
    values (v_ws, 'group', 'general-chat', true, v_uid) returning id into v_conv;
  insert into public.conversation_members (conversation_id, user_id, role) values (v_conv, v_uid, 'admin');
  perform public.log_audit(v_ws, v_uid, 'workspace.created', 'workspace', v_ws::text, jsonb_build_object('slug', v_slug));
  return v_ws;
exception when unique_violation then
  raise exception 'slug_taken';
end $$;

create function public.create_invitation(p_workspace uuid, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_role text := public.ws_role(p_workspace); v_email text := lower(btrim(p_email));
  v_max integer; v_used integer; v_id uuid;
begin
  if v_role is null or v_role = 'member' then raise exception 'forbidden'; end if;
  if p_role not in ('admin', 'member') then raise exception 'invalid_role'; end if;
  if p_role = 'admin' and v_role <> 'owner' then raise exception 'forbidden'; end if;
  if not public.ws_is_open(p_workspace) then raise exception 'workspace_not_active'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email'; end if;

  if exists (select 1 from public.workspace_members m join public.profiles pr on pr.id = m.user_id
             where m.workspace_id = p_workspace and pr.email = v_email) then
    raise exception 'already_member';
  end if;

  select p.max_members into v_max from public.subscriptions s join public.plans p on p.id = s.plan_id where s.workspace_id = p_workspace;
  select (select count(*) from public.workspace_members where workspace_id = p_workspace)
       + (select count(*) from public.workspace_invitations where workspace_id = p_workspace and status = 'pending' and expires_at > now())
    into v_used;
  if v_max is not null and v_used >= v_max then raise exception 'plan_member_limit_reached'; end if;

  -- expire stale pending invitation for the same email so the unique pending index does not block re-inviting
  update public.workspace_invitations set status = 'expired', responded_at = now()
   where workspace_id = p_workspace and invited_email = v_email and status = 'pending' and expires_at <= now();

  insert into public.workspace_invitations (workspace_id, invited_email, role, invited_by)
  values (p_workspace, v_email, p_role, v_uid) returning id into v_id;
  perform public.log_audit(p_workspace, v_uid, 'invitation.created', 'invitation', v_id::text, jsonb_build_object('email', v_email, 'role', p_role));
  return v_id;
exception when unique_violation then
  raise exception 'invitation_exists';
end $$;

create function public.revoke_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid;
begin
  select workspace_id into v_ws from public.workspace_invitations where id = p_invitation and status = 'pending';
  if v_ws is null then raise exception 'not_found'; end if;
  if not public.is_ws_admin(v_ws) then raise exception 'forbidden'; end if;
  update public.workspace_invitations set status = 'revoked', responded_at = now() where id = p_invitation;
  perform public.log_audit(v_ws, auth.uid(), 'invitation.revoked', 'invitation', p_invitation::text, '{}'::jsonb);
end $$;

create function public.my_pending_invitations()
returns table (id uuid, workspace_id uuid, workspace_name text, role text, invited_by_name text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.workspace_id, w.name, i.role, pr.display_name, i.expires_at
  from public.workspace_invitations i
  join public.workspaces w on w.id = i.workspace_id and w.status = 'active'
  join public.profiles pr on pr.id = i.invited_by
  where public.is_active_user()
    and i.status = 'pending' and i.expires_at > now()
    and i.invited_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  order by i.created_at desc;
$$;

create function public.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_inv public.workspace_invitations%rowtype;
begin
  if v_uid is null or not public.is_active_user() then raise exception 'forbidden'; end if;
  select * into v_inv from public.workspace_invitations where id = p_invitation for update;
  if not found or v_inv.invited_email <> lower(coalesce(auth.jwt() ->> 'email', '')) then raise exception 'not_found'; end if;
  if v_inv.status <> 'pending' then raise exception 'invitation_not_pending'; end if;
  if v_inv.expires_at <= now() then
    update public.workspace_invitations set status = 'expired', responded_at = now() where id = v_inv.id;
    raise exception 'invitation_expired';
  end if;
  if not public.ws_is_open(v_inv.workspace_id) then raise exception 'workspace_not_active'; end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_inv.workspace_id, v_uid, v_inv.role) on conflict do nothing;
  -- everybody who joins is added to the workspace default group (documented design decision)
  insert into public.conversation_members (conversation_id, user_id, role)
  select c.id, v_uid, 'member' from public.conversations c
  where c.workspace_id = v_inv.workspace_id and c.is_default on conflict do nothing;

  update public.workspace_invitations set status = 'accepted', responded_at = now() where id = v_inv.id;
  perform public.log_audit(v_inv.workspace_id, v_uid, 'invitation.accepted', 'invitation', v_inv.id::text, jsonb_build_object('role', v_inv.role));
  return v_inv.workspace_id;
end $$;

create function public.remove_member(p_workspace uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role text := public.ws_role(p_workspace); v_target text;
begin
  if v_role is null or v_role = 'member' then raise exception 'forbidden'; end if;
  select role into v_target from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  if v_target is null then raise exception 'not_found'; end if;
  if v_target = 'owner' then raise exception 'forbidden'; end if;
  if v_role = 'admin' and v_target <> 'member' then raise exception 'forbidden'; end if;
  if not public.ws_is_open(p_workspace) then raise exception 'workspace_not_active'; end if;

  delete from public.conversation_members cm using public.conversations c
   where cm.conversation_id = c.id and c.workspace_id = p_workspace and cm.user_id = p_user;
  delete from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  perform public.log_audit(p_workspace, auth.uid(), 'member.removed', 'user', p_user::text, jsonb_build_object('role', v_target));
end $$;

create function public.set_member_role(p_workspace uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_target text;
begin
  if not public.is_ws_owner(p_workspace) then raise exception 'forbidden'; end if;
  if p_role not in ('admin', 'member') then raise exception 'invalid_role'; end if;
  if p_user = auth.uid() then raise exception 'forbidden'; end if;
  select role into v_target from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  if v_target is null then raise exception 'not_found'; end if;
  if v_target = 'owner' then raise exception 'forbidden'; end if;
  update public.workspace_members set role = p_role where workspace_id = p_workspace and user_id = p_user;
  perform public.log_audit(p_workspace, auth.uid(), 'member.role_changed', 'user', p_user::text, jsonb_build_object('from', v_target, 'to', p_role));
end $$;

create function public.leave_workspace(p_workspace uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role text := public.ws_role(p_workspace);
begin
  if v_role is null then raise exception 'forbidden'; end if;
  if v_role = 'owner' then raise exception 'owner_cannot_leave'; end if;
  delete from public.conversation_members cm using public.conversations c
   where cm.conversation_id = c.id and c.workspace_id = p_workspace and cm.user_id = auth.uid();
  delete from public.workspace_members where workspace_id = p_workspace and user_id = auth.uid();
  perform public.log_audit(p_workspace, auth.uid(), 'member.left', 'user', auth.uid()::text, '{}'::jsonb);
end $$;

create function public.create_direct_conversation(p_workspace uuid, p_other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_key text; v_id uuid;
begin
  if not public.is_ws_member(p_workspace) then raise exception 'forbidden'; end if;
  if not public.ws_is_open(p_workspace) then raise exception 'workspace_not_active'; end if;
  if p_other is null or p_other = v_me then raise exception 'invalid_participant'; end if;
  if not exists (select 1 from public.workspace_members m join public.profiles pr on pr.id = m.user_id
                 where m.workspace_id = p_workspace and m.user_id = p_other and pr.status = 'active') then
    raise exception 'invalid_participant';
  end if;
  v_key := least(v_me::text, p_other::text) || ':' || greatest(v_me::text, p_other::text);

  select id into v_id from public.conversations where workspace_id = p_workspace and type = 'direct' and direct_key = v_key;
  if v_id is null then
    insert into public.conversations (workspace_id, type, direct_key, created_by)
    values (p_workspace, 'direct', v_key, v_me)
    on conflict (workspace_id, direct_key) where type = 'direct' do nothing
    returning id into v_id;
    if v_id is null then
      select id into v_id from public.conversations where workspace_id = p_workspace and type = 'direct' and direct_key = v_key;
    end if;
  end if;
  insert into public.conversation_members (conversation_id, user_id) values (v_id, v_me), (v_id, p_other) on conflict do nothing;
  return v_id;
end $$;

create function public.create_group(p_workspace uuid, p_title text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_title text := btrim(p_title); v_id uuid; v_ids uuid[]; v_valid integer;
begin
  if not public.is_ws_member(p_workspace) then raise exception 'forbidden'; end if;
  if not public.ws_is_open(p_workspace) then raise exception 'workspace_not_active'; end if;
  if char_length(v_title) < 1 or char_length(v_title) > 80 then raise exception 'invalid_name'; end if;
  select coalesce(array_agg(distinct u), '{}') into v_ids from unnest(coalesce(p_members, '{}')) u where u <> v_me;
  if coalesce(array_length(v_ids, 1), 0) > 200 then raise exception 'too_many_members'; end if;
  select count(*) into v_valid from public.workspace_members m join public.profiles pr on pr.id = m.user_id
   where m.workspace_id = p_workspace and m.user_id = any (v_ids) and pr.status = 'active';
  if v_valid <> coalesce(array_length(v_ids, 1), 0) then raise exception 'invalid_participant'; end if;

  insert into public.conversations (workspace_id, type, title, created_by) values (p_workspace, 'group', v_title, v_me) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, role) values (v_id, v_me, 'admin');
  insert into public.conversation_members (conversation_id, user_id) select v_id, u from unnest(v_ids) u;
  return v_id;
end $$;

-- FR-19: group administrators manage membership. Workspace admins get NO automatic access (BR-04).
create function public.add_conversation_member(p_conversation uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ws uuid;
begin
  if not public.is_conv_admin(p_conversation) then raise exception 'forbidden'; end if;
  select workspace_id into v_ws from public.conversations where id = p_conversation and type = 'group';
  if v_ws is null then raise exception 'not_found'; end if;
  if not public.ws_is_open(v_ws) then raise exception 'workspace_not_active'; end if;
  if not exists (select 1 from public.workspace_members m join public.profiles pr on pr.id = m.user_id
                 where m.workspace_id = v_ws and m.user_id = p_user and pr.status = 'active') then
    raise exception 'invalid_participant';
  end if;
  insert into public.conversation_members (conversation_id, user_id) values (p_conversation, p_user) on conflict do nothing;
end $$;

create function public.remove_conversation_member(p_conversation uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_default boolean;
begin
  select is_default into v_default from public.conversations where id = p_conversation and type = 'group';
  if v_default is null then raise exception 'not_found'; end if;
  if v_default then raise exception 'default_group_locked'; end if;
  if not (public.is_conv_admin(p_conversation) or (p_user = auth.uid() and public.is_conv_member(p_conversation))) then
    raise exception 'forbidden';
  end if;
  delete from public.conversation_members where conversation_id = p_conversation and user_id = p_user;
end $$;

-- WhatsApp-like rules (user decision, TBD-12 edit/delete part): edit within 15 min, delete-for-everyone within 48 h, sender only.
create function public.edit_message(p_message uuid, p_body text) returns public.messages
language plpgsql security definer set search_path = '' as $$
declare v_msg public.messages%rowtype; v_body text := btrim(p_body);
begin
  select * into v_msg from public.messages where id = p_message for update;
  if not found or v_msg.sender_id <> auth.uid() or not public.can_post(v_msg.conversation_id) then raise exception 'forbidden'; end if;
  if v_msg.deleted_at is not null then raise exception 'message_deleted'; end if;
  if v_msg.created_at < now() - interval '15 minutes' then raise exception 'edit_window_closed'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 4000 then raise exception 'invalid_message'; end if;
  update public.messages set body = v_body, edited_at = now(), updated_at = now() where id = p_message returning * into v_msg;
  return v_msg;
end $$;

create function public.delete_message(p_message uuid) returns public.messages
language plpgsql security definer set search_path = '' as $$
declare v_msg public.messages%rowtype;
begin
  select * into v_msg from public.messages where id = p_message for update;
  if not found or v_msg.sender_id <> auth.uid() or not public.can_post(v_msg.conversation_id) then raise exception 'forbidden'; end if;
  if v_msg.deleted_at is not null then return v_msg; end if;
  if v_msg.created_at < now() - interval '48 hours' then raise exception 'delete_window_closed'; end if;
  update public.messages set body = '', deleted_at = now(), updated_at = now() where id = p_message returning * into v_msg;
  return v_msg;
end $$;

-- SECURITY INVOKER: RLS still applies; users only see conversations they belong to (FR-36..40).
create function public.list_conversations(p_workspace uuid)
returns table (
  id uuid, type text, title text, is_default boolean, last_message_at timestamptz,
  last_message_body text, last_message_sender uuid, last_message_deleted boolean,
  other_user_id uuid, other_display_name text, unread_count bigint, my_role text
)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.type, c.title, c.is_default, c.last_message_at,
         lm.body, lm.sender_id, (lm.deleted_at is not null),
         ou.id, ou.display_name,
         (select count(*) from public.messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.deleted_at is null and m.created_at > me.last_read_at),
         me.role
  from public.conversations c
  join public.conversation_members me on me.conversation_id = c.id and me.user_id = auth.uid()
  left join lateral (
    select m.body, m.sender_id, m.deleted_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc, m.id desc limit 1) lm on true
  left join lateral (
    select pr.id, pr.display_name from public.conversation_members cm2
    join public.profiles pr on pr.id = cm2.user_id
    where c.type = 'direct' and cm2.conversation_id = c.id and cm2.user_id <> auth.uid() limit 1) ou on true
  where c.workspace_id = p_workspace
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

-- Read tracking (conversation_members.last_read_at, used for unread counts). SECURITY INVOKER: RLS applies,
-- and the server clock (not the browser clock) decides the read time.
create function public.mark_read(p_conversation uuid) returns void
language sql security invoker set search_path = '' as $$
  update public.conversation_members set last_read_at = now()
  where conversation_id = p_conversation and user_id = auth.uid();
$$;
