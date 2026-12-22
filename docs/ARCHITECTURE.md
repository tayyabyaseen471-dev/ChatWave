# Architecture

ChatWave is a **modular monolith**: one React SPA, one deployable Express app, one Supabase project.

```
Browser (React + JS)
  ├── supabase-js ──► Supabase Auth · PostgreSQL (RLS) · Realtime   (everyday user operations)
  └── fetch ────────► Express API ─► Supabase (user JWT → RLS applies; service role only after explicit checks)
```

## Who does what
| Layer | Responsibility |
|---|---|
| React | UI, routing, state, Supabase client calls under the user's JWT, realtime subscriptions |
| Supabase Auth | Registration, login, e-mail verification, recovery, sessions (no custom passwords) |
| PostgreSQL | Source of truth. Tables, constraints, **RLS**, SECURITY DEFINER RPCs for multi-row/privileged transitions |
| Realtime | `postgres_changes` (RLS-filtered), private Broadcast (typing), private Presence (online) |
| Express | Invitations (+ optional e-mail), workspace close, account export/delete, support intake, platform-operator API, health probes, audit |

## Rules followed
* Browser holds only the anon key. Service-role key exists only in `backend/.env`.
* Express acts **as the user** (`userClient(token)`) for user operations so RLS keeps applying; `adminClient` is used only in `platform/*` (after `requirePlatformAdmin`), `account.deleteAccount`, `workspaces.closeWorkspace` (after owner check) and audit writes.
* Realtime events only *notify*; the client refetches persisted history after reconnect (BR-06).
* A message is shown as sent only after the INSERT returns (BR-05). Retry reuses `client_id` so a duplicate is impossible (unique constraint).

## Design decisions made where the SRS is silent
* Workspace creation also creates the default group `general-chat`; everyone who joins is added to it.
* Conversation access requires **both** conversation membership **and** current workspace membership, so removing a workspace member immediately cuts access (BR-09).
* Suspended / closed workspace: members can still read workspace data, but cannot post, invite, create conversations or edit settings (FR-47 interpretation). Closed workspaces cannot be reopened from the UI.
* Edit window 15 min, delete-for-everyone window 48 h (WhatsApp-style, per your TBD-12 decision). Deleted messages keep a tombstone with the body erased.
* Platform operator is a separate table (`platform_admins`), never a workspace role.

## Out of scope in this release (per SRS 1.4)
Payments/checkout, file attachments (Supabase Storage), voice/video, native apps, AI features, end-to-end encryption.
