# Testing

**Honest status: no test has been executed yet.** The build environment had no network, so `npm install`, `vite build`, `vitest` and the live Supabase checks could not run. What *was* done: Node `--check` syntax verification of every backend file, and esbuild parse + import-resolution of every frontend file (passed). Run the suites below on your machine and record results here.

| Suite | Command | What it covers | Result |
|---|---|---|---|
| Backend API (mocked Supabase) | `npm test --prefix backend` | health, security headers, 401/403 paths, validation, invite route, error format | _not run_ |
| Frontend unit/smoke | `npm test --prefix frontend` | formatters, slug rules, modal a11y, config screen | _not run_ |
| Live authorization (SEC-12) | `npm run test:rls` (needs `backend/.env`) | 5 real users: outsider isolation, admin cannot read private groups, role escalation, sender spoofing, protected columns, platform_admins hidden, removal revokes access, idempotent retry | _not run_ |
| Production build | `npm run build` | Vite compile of the frontend | _not run_ |

## Manual scenarios (two browsers, two accounts)
1. Register → verify e-mail → sign in → create workspace (lands in `# general-chat`).
2. Invite 2nd account → sign in as it → accept on onboarding page → both see each other online.
3. Send messages both ways; verify instant arrival, typing line, refresh keeps history.
4. Disconnect network 20 s on one side while the other sends → reconnect → message appears (reconciliation).
5. Edit within 15 min, delete → "This message was deleted" on both sides.
6. Create group with admin account **without** adding the owner → owner must not see it.
7. Remove member → their open chat denies access after refresh.
8. Reach plan limit (Free = 5) → invite fails with plan message.
9. Provision an operator (`npm run admin:create -- you@mail`) → `/platform` pages load; a normal user is redirected.

## Not covered
Load/latency (NFR-01..03), cross-browser, mobile devices, accessibility audit, E2E browser automation (Playwright not wired).
