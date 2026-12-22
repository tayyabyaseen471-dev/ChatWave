# Database Schema

Migrations (run in order): `supabase/migrations/20261219000001_schema.sql` (tables), `…02_functions.sql` (helpers, triggers, RPCs), `…03_rls_and_grants.sql` (RLS, grants, realtime, plans), `…04_…` (operator provisioning notes).

| Table | Purpose | Key constraints |
|---|---|---|
| `profiles` | 1:1 with `auth.users` (id = auth id); name, e-mail copy, status active/suspended/deleted | name 1–80; no password column |
| `platform_admins` | Platform operators | PK user_id; **no client privileges** |
| `plans` | free / pro / business definitions and limits | illustrative limits (TBD-02) |
| `workspaces` | Tenant; unique `slug`; status active/suspended/closed | slug regex; owner FK restrict |
| `workspace_members` | (workspace, user, role owner/admin/member) | PK pair; exactly one owner per workspace (partial unique index) |
| `workspace_invitations` | Invitation lifecycle | lowercase e-mail; one pending per (workspace, e-mail); default 7-day expiry |
| `conversations` | direct/group | CHECK shape; unique `(workspace_id, direct_key)` for direct pairs |
| `conversation_members` | Membership, role, `last_read_at` | PK pair |
| `messages` | Persistent messages | body 1–4000 unless deleted; unique `(conversation_id, sender_id, client_id)`; index `(conversation_id, created_at desc, id desc)` |
| `subscriptions` | Plan per workspace | one row per workspace |
| `usage_records` | members / storage_mb counters | maintained by trigger |
| `audit_events` | Security/admin events | no FK on actor (survives deletion) |
| `support_requests` | Support, abuse, plan change, data requests | status open/in_progress/resolved |

Triggers: `handle_new_user`, `sync_profile_email`, `enforce_member_limit` (BR-08), `refresh_member_usage`, `touch_conversation`, `set_updated_at`.

RPCs (all `SECURITY DEFINER` with `search_path=''` except the two noted): `create_workspace`, `create_invitation`, `revoke_invitation`, `my_pending_invitations`, `accept_invitation`, `remove_member`, `set_member_role`, `leave_workspace`, `create_direct_conversation`, `create_group`, `add_conversation_member`, `remove_conversation_member`, `edit_message`, `delete_message`; `list_conversations` and `mark_read` are `SECURITY INVOKER` (RLS applies).

Not created because the SRS does not require them in this release: attachments, reactions, notifications table, per-message read receipts.
