# Express API (base `http://localhost:4000/api`)

All routes except `/health*` need `Authorization: Bearer <Supabase access token>`. Errors: `{ "error": { "code", "message" } }`. Rate limit: 120 requests/minute/IP. Everyday data access (messages, conversations, profile, settings) goes **directly to Supabase under RLS** and has no Express endpoint by design.

| Method & path | Who | Purpose |
|---|---|---|
| `GET /health` | public | Liveness |
| `GET /health/ready` | public | Readiness (Supabase DB + Auth reachable) |
| `GET /me` | user | Verified identity + `isPlatformAdmin` |
| `POST /workspaces/:id/invitations` `{email, role: member\|admin}` | owner/admin (admin role: owner only) | Create invitation (limit + role checks in SQL); optional e-mail |
| `DELETE /workspaces/:id/invitations/:invitationId` | owner/admin | Revoke |
| `POST /workspaces/:id/close` `{confirmName}` | owner | Close workspace (confirmation must equal name) |
| `GET /account/export` | user | JSON export of own profile, memberships, messages |
| `POST /account/delete` `{confirm:"DELETE"}` | user | Anonymise + lock account; blocked while owning an open workspace |
| `POST /support` `{workspaceId?, category, subject, body}` | user | Create support/abuse/plan-change/data request |
| `GET /support/mine` | user | Own requests |
| `GET /platform/overview` | operator | Counts, health samples, recent audit |
| `GET /platform/customers` | operator | Workspaces with owner, plan, members |
| `PATCH /platform/customers/:id` `{status?, planId?}` | operator | Suspend/reactivate; change plan (audited) |
| `GET /platform/audit?limit&workspaceId&eventType` | operator | Audit events |
| `GET /platform/support?status` · `PATCH /platform/support/:id {status}` | operator | Support queue |

Status codes: 400 validation, 401 missing/invalid token, 403 forbidden/inactive, 404, 409 conflict/limit, 410 expired invitation, 429 rate limited, 5xx generic message only.

Supabase RPCs called by the browser are listed in DATABASE_SCHEMA.md.
