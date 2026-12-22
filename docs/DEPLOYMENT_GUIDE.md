# Deployment Guide (documentation only — nothing has been deployed)

1. **Supabase production project** (region per TBD-04). Run the four migrations (SQL editor or `supabase db push`). Do **not** run `seed:dev`.
2. **Auth settings**: Site URL = production frontend URL; add `https://<frontend>/reset-password` and `/signin` to redirect URLs; keep *Confirm e-mail* on; configure a real SMTP provider (TBD-09) — the built-in sender is heavily rate limited; enable Google/GitHub only if you configured them.
3. **Backend** (Render, Railway, Fly.io, a VPS…): Node ≥ 22.9 (22 LTS), `npm ci --omit=dev --prefix backend`, start `node src/server.js`. Secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URL=https://your-frontend`, `NODE_ENV=production`. Put it behind HTTPS.
4. **Frontend** (Netlify, Vercel, Cloudflare Pages…): build `npm run build --prefix frontend`, publish `frontend/dist`, add SPA fallback (all paths → `index.html`). Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL=https://your-backend`.
5. **Operator**: `npm run admin:create -- operator@yourdomain` using production env.
6. **Backups**: enable Supabase backups/PITR (plan-dependent), document RPO/RTO (TBD-06), and rehearse a restore into a test project (FR-60).
7. **Monitoring**: Supabase logs + backend JSON logs; alert on `/api/health/ready` failing (NFR-06).
8. Separate dev and prod projects and keys. Never reuse development demo accounts.
