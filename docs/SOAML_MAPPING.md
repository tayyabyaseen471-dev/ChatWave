# SoaML → Modular Monolith Mapping

Source: `ChatWave_SoaML_Enhanced.docx` (logical service boundaries, not separately deployed services).

| SoaML participant | Responsibility | Where it lives | Interface |
|---|---|---|---|
| Authentication Service | Identity and session validation | Supabase Auth; `backend/src/middleware/auth.js` (token verification); `AuthContext.jsx` | `signUp/signIn/...`, `requireAuth` |
| User / Profile Service | Profile and account info | `profiles` + trigger `handle_new_user`; `Settings.jsx`; `backend/modules/me`, `account` | `GET /api/me`, profile update (RLS) |
| Workspace / Tenant Service | Membership + tenant isolation | `workspaces*`, RPCs `create_workspace`, `create_invitation`, `accept_invitation`, `remove_member`, `set_member_role`; `backend/modules/workspaces` | RPCs + `/api/workspaces/*` |
| Chat / Message Service | Conversation access, persistent messages, history | `conversations*`, `messages`, RPCs `create_direct_conversation`, `create_group`, `list_conversations`, `edit/delete_message`; `ChatContext.jsx` | `messages` insert/select (RLS), RPCs |
| Realtime Notification Service | Authorised message events, typing, presence | Supabase Realtime + policies on `realtime.messages`; `ChatContext.jsx` | Channels `conv:<id>`, `ws:<id>`, postgres_changes |
| Email Delivery Service | Recovery + invitation e-mail | Supabase Auth e-mail (TBD-09); optional `inviteUserByEmail` | — |
| Trusted Server Functions | Privileged operations | Express `backend/src/modules/*` | `/api/*` |

**Message-submission contract** (SoaML Service Contract diagram): verify session → verify conversation membership → validate content → persist → publish event. Implemented as: JWT on request → `messages_insert` policy (`sender_id = auth.uid()` and `can_post()`) → `CHECK` on body → row stored → Realtime `INSERT` event. Failure returns an error and the UI shows *Retry*.

**API Gateway** in the diagrams is represented by Express for trusted operations and by PostgREST/Supabase for RLS-protected data access; there is no separate gateway process.
