# Security

## Controls implemented
* **Authentication**: Supabase Auth only; the backend verifies every token with `auth.getUser(token)` and rejects suspended/deleted accounts.
* **Authorization in the database**: RLS enabled on all 13 tables; client roles have *no* default privileges (`revoke all` then explicit column-level grants); roles/memberships/subscriptions can change only through RPCs or the service role.
* **Private conversations**: no policy gives workspace owners/admins message access (BR-04). Conversation access additionally requires current workspace membership (BR-09).
* **Protected columns**: users cannot update `profiles.status/email`, `workspaces.owner_id/status`, membership roles, subscriptions (column grants + no policies).
* **Operator access**: separate `platform_admins` table with zero client privileges; backend re-checks on every `/api/platform` call; provisioning only via SQL/script; all operator mutations are audited.
* **Realtime**: private channels; `realtime.messages` policies call `realtime_topic_allowed()` for subscribe *and* publish.
* **Backend**: Helmet headers, CORS allow-list, JSON body limit 32 kB, rate limit, zod validation, centralized error handler that never returns internals, structured logs that redact tokens/keys/bodies.
* **SECURITY DEFINER hygiene**: `search_path = ''`, schema-qualified names, explicit role checks inside, `EXECUTE` revoked from PUBLIC/anon and re-granted only where needed. `log_audit` is service-role only.
* **XSS**: React escapes content; message bodies are rendered as text only.
* **Secrets**: `.env` ignored by git; service-role key backend-only.

## Known gaps / your decisions needed
* Nothing has been penetration-tested; `npm run test:rls` must be run against your project (SEC-12).
* Invitation acceptance trusts the JWT e-mail claim; keep **Confirm e-mail** enabled in Supabase so addresses are verified.
* Per-row policy functions are fine for MVP; re-check query plans before large scale.
* No CAPTCHA/brute-force protection beyond Supabase Auth defaults and the API rate limiter.
* Retention, privacy notice, terms, incident response (SEC-11, TBD-07/10) are not yet written.
* Message edit/delete are not audit-logged (content-free logging policy); decide if needed.

## Incident basics (placeholder until TBD-11)
Rotate the service-role key in Supabase → update backend host secrets → review `audit_events` → disable affected users (`profiles.status='suspended'`).
