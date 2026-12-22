# Requirements Traceability Matrix

Source: `ChatWave_SaaS_SRS_Ali_Hassan.docx` (v1.0, 21 Oct 2026). Status vocabulary from the master prompt, with one honest addition: **Implemented (not yet run)** means the code is written and syntax/import-checked, but it has **not been executed against a live Supabase project** by the author. Nothing here is marked *Tested* or *Verified* because no test has been run end-to-end yet.

| ID | Requirement | Pri | Module | Implementation (DB / API / UI) | Test | Status |
|---|---|---|---|---|---|---|
| FR-01 | Register with e-mail + approved method | P0 | Auth | SignIn.jsx register → supabase.auth.signUp; handle_new_user trigger → profiles | Manual (setup guide §14) | Implemented (not yet run) |
| FR-02 | Sign in / out / recover access | P0 | Auth | SignIn.jsx, ResetPassword.jsx, AuthContext | Manual | Implemented (not yet run) |
| FR-03 | View/update display name, avatar when supported, settings | P0 | Profiles | Settings.jsx 'My profile'; profiles RLS + column grant (avatar upload not built: storage out of scope) | Manual + test:rls (status protected) | Partial: display name only |
| FR-04 | Route to workspace selection/creation when onboarding incomplete | P0 | Onboarding | HomeRedirect.jsx, Onboarding.jsx | Manual | Implemented (not yet run) |
| FR-05 | Account status; deny suspended/deleted | P0 | Auth | profiles.status, is_active_user() in every policy, requireAuth, AuthContext sign-out | Manual | Implemented (not yet run) |
| FR-06 | Create workspace with unique id + name | P0 | Workspaces | create_workspace RPC, Onboarding.jsx | test:rls, manual | Implemented (not yet run) |
| FR-07 | Workspace-owned records reference workspace | P0 | DB | workspace_id FKs on members, invitations, conversations, subscriptions, usage | Migration review | Implemented (not yet run) |
| FR-08 | Owner/admin issue invitations | P0 | Workspaces | create_invitation RPC, POST /api/workspaces/:id/invitations, Settings invite modal | test:rls, api.test | Implemented (not yet run) |
| FR-09 | Invitation status + expiry; only invitee accepts | P0 | Workspaces | workspace_invitations, accept_invitation (jwt email match), my_pending_invitations | Manual | Implemented (not yet run) |
| FR-10 | Store membership + role | P0 | Workspaces | workspace_members | test:rls | Implemented (not yet run) |
| FR-11 | Admins remove members, revoke access | P0 | Workspaces | remove_member RPC (also removes conversation memberships) | test:rls | Implemented (not yet run) |
| FR-12 | No cross-workspace private data access | P0 | Security | RLS on all tables via is_ws_member / is_conv_member | test:rls | Implemented (not yet run) |
| FR-13 | Switch workspaces | P0 | Workspaces | Sidebar workspace menu, WorkspaceLayout | Manual | Implemented (not yet run) |
| FR-14 | One-to-one conversation in same workspace | P0 | Conversations | create_direct_conversation, NewDirectModal | Manual | Implemented (not yet run) |
| FR-15 | No duplicate direct conversation per pair | P0 | DB | direct_key + unique partial index; RPC reuse | Manual SQL | Implemented (not yet run) |
| FR-16 | Create group + name | P0 | Conversations | create_group, CreateGroupModal (Figma 04) | Manual | Implemented (not yet run) |
| FR-17 | Add eligible members to group | P0 | Conversations | create_group / add_conversation_member | Manual | Implemented (not yet run) |
| FR-18 | Current membership record per participant | P0 | DB | conversation_members | test:rls | Implemented (not yet run) |
| FR-19 | Group admins manage membership | P1 | Conversations | add/remove_conversation_member, ConversationMembersModal | Manual | Implemented (not yet run) |
| FR-20 | Deny access to non-members | P0 | Security | is_conv_member() policies | test:rls | Implemented (not yet run) |
| FR-21 | Send text message | P0 | Messaging | messages insert policy, ChatContext.sendMessage | Manual | Implemented (not yet run) |
| FR-22 | Validate sender, membership, content | P0 | Messaging | messages_insert WITH CHECK + body CHECK (1-4000) | test:rls | Implemented (not yet run) |
| FR-23 | Persist id, conversation, sender, server timestamp | P0 | DB | messages table, default now() | Manual | Implemented (not yet run) |
| FR-24 | Display content, sender, timestamp | P0 | Messaging | Chat.jsx, MessageItem.jsx | Manual | Implemented (not yet run) |
| FR-25 | Stable order + pagination | P0 | Messaging | (created_at,id) index, keyset 'Load older' | Manual | Implemented (not yet run) |
| FR-26 | Failed-send detection + safe retry | P0 | Messaging | client_id idempotency unique constraint, Retry/Discard UI | test:rls (duplicate client_id) | Implemented (not yet run) |
| FR-27 | Restore history after reopen/sign-in | P0 | Messaging | fetchLatest on open | Manual | Implemented (not yet run) |
| FR-28 | Edit/delete only with documented rules | P1 | Messaging | edit_message (15 min), delete_message (48 h), sender only — WhatsApp-style per your decision; retention TBD-07 | Manual | Implemented (not yet run) |
| FR-29 | Notify participants when message stored | P0 | Realtime | postgres_changes on messages (RLS-filtered) | Manual 2-browser | Implemented (not yet run) |
| FR-30 | Show new messages without refresh | P0 | Realtime | ChatContext.applyServerMessage | Manual 2-browser | Implemented (not yet run) |
| FR-31 | Online status | P0 | Realtime | Presence on private channel ws:<id> | Manual 2-browser | Implemented (not yet run) |
| FR-32 | Typing indicator | P0 | Realtime | Broadcast on private channel conv:<id> | Manual 2-browser | Implemented (not yet run) |
| FR-33 | Typing expires | P0 | Realtime | 4 s TTL pruning interval; presence drops on disconnect | Manual | Implemented (not yet run) |
| FR-34 | Reconcile after disconnect | P0 | Realtime | reconcile() on resubscribe / online event | Manual (toggle network) | Implemented (not yet run) |
| FR-35 | Block unauthorised subscribe/broadcast | P0 | Realtime | realtime.messages policies + realtime_topic_allowed() | Manual (SQL editor check) | Implemented (not yet run) |
| FR-36 | List authorised conversations in workspace | P0 | Navigation | list_conversations (security invoker) | test:rls | Implemented (not yet run) |
| FR-37 | Name, preview, last activity | P0 | Navigation | Sidebar + list_conversations (preview shown only in data; sidebar shows names) | Manual | Partial: preview/time returned by API, not rendered in sidebar (matches Figma) |
| FR-38 | Update list on new messages | P0 | Navigation | applyServerMessage updates preview/unread/order | Manual | Implemented (not yet run) |
| FR-39 | Defined ordering | P0 | Navigation | last_message_at desc | Manual | Implemented (not yet run) |
| FR-40 | No metadata leakage | P0 | Security | RLS on conversations/conversation_members | test:rls | Implemented (not yet run) |
| FR-41 | Workspace has plan/trial state | P1 | SaaS | subscriptions (Free at creation) | Manual | Implemented (not yet run) |
| FR-42 | Configurable plans/entitlements/limits | P1 | SaaS | plans table; operator changes plan via Customers page | Manual | Implemented (not yet run) |
| FR-43 | Check entitlements before restricted action | P1 | SaaS | enforce_member_limit trigger, create_invitation limit check | Manual | Implemented (not yet run) |
| FR-44 | Track usage | P1 | SaaS | usage_records (members). Storage not tracked: no file sharing | Manual | Partial: members only |
| FR-45 | Explain limit + next step | P1 | SaaS | friendly error + Billing page | Manual | Implemented (not yet run) |
| FR-46 | Members cannot modify subscription | P0 | Security | No write grants/policies on subscriptions/usage_records | test:rls | Implemented (not yet run) |
| FR-47 | Define access when trial/subscription inactive | P1 | SaaS | Documented: suspended/closed workspace = read-only/blocked (ARCHITECTURE.md) | Review | Defined; trial expiry automation not built |
| FR-48 | Public pricing page | P1 | Billing | plans readable by anon; no public marketing page built | — | Not implemented (data ready) |
| FR-49 | Owner starts purchase/plan change via provider | P1 | Billing | Provider not selected (TBD-03). 'Manage plan' creates a plan_change support request | — | Blocked: TBD-03 |
| FR-50 | Verify provider notifications | P1 | Billing | — | — | Blocked: TBD-03 |
| FR-51 | Handle provider lifecycle events | P1 | Billing | — | — | Blocked: TBD-03 |
| FR-52 | Show plan + status to owners | P1 | Billing | Billing.jsx | Manual | Implemented (not yet run) |
| FR-53 | Define cancellation timing | P1 | Billing | Column cancel_at_period_end exists; policy undecided (TBD-03) | — | Blocked: TBD-03 |
| FR-54 | Record billing state changes | P1 | Billing | audit_events 'subscription.plan_changed' | Manual | Implemented (not yet run) |
| FR-55 | Operator monitors health/errors/usage | P1 | Platform | Platform Overview/Service health (DB + Auth probes; Realtime not probed) | Manual | Partial |
| FR-56 | Record security-relevant admin events | P1 | Platform | log_audit in RPCs + backend; Audit log page | Manual | Implemented (not yet run) |
| FR-57 | Abuse/support process | P1 | Platform | support_requests, POST /api/support, Support requests page. Report-message button not built | Manual | Partial |
| FR-58 | Deactivation/closure/deletion procedures | P1 | Lifecycle | POST /api/workspaces/:id/close, POST /api/account/delete (retention periods TBD-07) | Manual | Implemented (not yet run) |
| FR-59 | Authorised data export | P1 | Lifecycle | GET /api/account/export (own data) | Manual | Implemented (not yet run) |
| FR-60 | Backup/recovery procedures | P1 | Ops | DEPLOYMENT_GUIDE.md (documentation only; RPO/RTO TBD-06) | — | Documented only |
| SEC-01 | Authenticate before protected access | P0 | Security | requireAuth, ProtectedRoute, RLS to authenticated | api.test | Implemented (not yet run) |
| SEC-02 | RLS enabled/tested; grants restrict clients | P0 | Security | Migration 0003 + scripts/rls-check.js | test:rls | Implemented (not yet run) |
| SEC-03 | Verify workspace membership | P0 | Security | is_ws_member in policies | test:rls | Implemented (not yet run) |
| SEC-04 | Verify conversation membership | P0 | Security | is_conv_member | test:rls | Implemented (not yet run) |
| SEC-05 | Validate sender + permissions on submit | P0 | Security | messages_insert check | test:rls | Implemented (not yet run) |
| SEC-06 | Private realtime channels authorise subscribe + publish | P0 | Security | realtime.messages policies | Manual | Implemented (not yet run) |
| SEC-07 | Admin/role/subscription actions role-restricted | P0 | Security | RPC role checks, requirePlatformAdmin | test:rls + api.test | Implemented (not yet run) |
| SEC-08 | No secrets in client/repo | P0 | Security | Service key backend-only; .env ignored | Review | Implemented (not yet run) |
| SEC-09 | Validate input, size limits, safe errors | P0 | Security | zod validators, DB CHECKs, errorHandler | api.test | Implemented (not yet run) |
| SEC-10 | Log security events without content | P0 | Security | audit_events; logger redacts body/token | Review | Implemented (not yet run) |
| SEC-11 | Document deletion/retention/incident processes | P0 | Security | SECURITY.md (retention values TBD-07) | Review | Partial: values pending |
| SEC-12 | Automated tests for denied read/insert/update/delete | P0 | Security | scripts/rls-check.js (live) | test:rls | Implemented (needs your Supabase project) |
| NFR-01 | p95 message latency < 1 s | — | Perf | Architecture supports; not measured | Load test required | Not verified |
| NFR-02 | p95 list/history < 2 s | — | Perf | Indexes in place; not measured | Load test required | Not verified |
| NFR-03 | 100 concurrent users tested | — | Perf | — | Load test required | Not verified |
| NFR-04 | 99.5% availability objective | — | Ops | Hosting-dependent (TBD-06) | — | Blocked: deployment |
| NFR-05 | Paginated history | — | Perf | LIMIT 30 + keyset paging | Manual | Implemented (not yet run) |
| NFR-06 | Monitor resources/connections | — | Ops | Supabase dashboard + /platform health | — | Partial |
| BR-01 | Workspace = tenant boundary | Mandatory | DB | workspace_id scoping + RLS | test:rls | Implemented (not yet run) |
| BR-02 | Workspace member before joining conversations | Mandatory | DB | create_* RPC checks | test:rls | Implemented (not yet run) |
| BR-03 | Conversation member to read/send | Mandatory | DB | is_conv_member | test:rls | Implemented (not yet run) |
| BR-04 | Admin/owner no automatic private-message access | Mandatory | DB | No admin policy on messages | test:rls | Implemented (not yet run) |
| BR-05 | Sent only after persistence confirmed | Mandatory | Frontend | Pending→replaced by DB row; failure shown | Manual | Implemented (not yet run) |
| BR-06 | Realtime does not replace DB | Mandatory | Frontend | History refetched on reconnect | Manual | Implemented (not yet run) |
| BR-07 | Only trusted server changes subscription | Mandatory | Backend | No client write path; operator via service role | test:rls | Implemented (not yet run) |
| BR-08 | Limits checked by backend/DB | Mandatory | DB | enforce_member_limit trigger | Manual | Implemented (not yet run) |
| BR-09 | Removal revokes future access | Mandatory | DB | remove_member + is_conv_member joins workspace_members | test:rls | Implemented (not yet run) |
| BR-10 | Destructive ops need authorisation/confirmation | Mandatory | Backend | close workspace & delete account confirmations | Manual | Implemented (not yet run) |

## Open decisions (SRS Appendix C) and how they were handled

| ID | Decision | Handling in this build |
|---|---|---|
| TBD-01 | Org-first vs personal workspaces | Any user may create a workspace; no separate personal mode |
| TBD-02 | Plan limits | Illustrative: Free 5, Pro 25, Business 500 members. Edit in `plans` |
| TBD-03 | Payment provider, currency, refunds | **Not selected → no checkout.** Prices shown as in Figma ("$0", "To confirm", "Custom") |
| TBD-04 | Region/hosting | Not decided; documented in DEPLOYMENT_GUIDE |
| TBD-05/06 | Targets, RPO/RTO | Not validated; no claims made |
| TBD-07 | Retention periods | Messages kept after account deletion as "Deleted user"; no automatic purge |
| TBD-08 | Browsers/mobile viewport | Proposed breakpoints 1100/860/720 px; needs approval |
| TBD-09 | E-mail provider | Supabase built-in e-mail (rate-limited). Optional `SEND_INVITE_EMAILS` |
| TBD-10 | Privacy notice/terms | Not provided; required before external customers |
| TBD-11 | Support SLA / abuse workflow | Minimal support-request queue only |
| TBD-12 | Edit/delete, read receipts, attachments, search | Edit/delete implemented (your WhatsApp-style decision). In-conversation search implemented. **Read receipts per message and file attachments not built** (unread counts use `last_read_at`) |
