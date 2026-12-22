# Setup Guide — Windows + VS Code (beginner friendly)

Estimated time: 30–40 minutes. Every command is typed in the **VS Code terminal** (Terminal → New Terminal).

## 1. Install the software
1. **Node.js 22 LTS** — https://nodejs.org → download the "LTS" Windows installer → Next, Next, Finish.
2. **VS Code** — https://code.visualstudio.com → install.
3. Restart VS Code, then check Node in the terminal:
   ```
   node -v
   npm -v
   ```
   `node -v` must print `v22.9.0` or higher. (Older? Install Node 22 LTS again.)

## 2. Open the project
Unzip `ChatWave.zip` to e.g. `C:\Projects\ChatWave`. In VS Code: **File → Open Folder…** → choose the `ChatWave` folder.

## 3. Install dependencies
```
npm run install:all
```
This downloads every library the project needs (root, backend, frontend). It can take a few minutes.

## 4. Create a Supabase project (free)
1. Go to https://supabase.com → **Sign in** → **New project**.
2. Name it `chatwave`, choose a strong database password (save it), pick the nearest region, **Create**. Wait until it finishes.

## 5. Get your keys
In the Supabase dashboard open **Project Settings → API** (or "API Keys"). Copy:
* **Project URL** (looks like `https://abcd.supabase.co`)
* **anon / publishable key** (public, safe for the browser)
* **service_role / secret key** (**private** — backend only, never share or commit it)

## 6. Create the database tables
Dashboard → **SQL Editor** → **New query**. Open each file below in VS Code, copy **all** its text, paste in the editor, press **Run**. Do them **in this order**, each must say "Success":
1. `supabase/migrations/20261219000001_schema.sql`
2. `supabase/migrations/20261219000002_functions.sql`
3. `supabase/migrations/20261219000003_rls_and_grants.sql`
4. `supabase/migrations/20261219000004_platform_admin_provisioning.sql`

(If one fails, do not continue — copy the red error message and send it to me.)

## 7. Fill the environment files
```
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```
Open `backend/.env` and fill `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Open `frontend/.env` and fill `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (same URL and anon key; **no** service key). Save both files.

## 8. Configure sign-in e-mails (Supabase → Authentication)
* **URL Configuration**: Site URL `http://localhost:5173`; add redirect URLs `http://localhost:5173/reset-password` and `http://localhost:5173/signin`.
* **Sign In / Providers → Email**: keep *Confirm email* ON (recommended; also protects invitations).
* For quick local testing you may turn *Confirm email* OFF — turn it back on before real use.
* Google/GitHub buttons work only after you enable those providers there; otherwise they show a "not enabled" message.

## 9. Start everything
```
npm run dev
```
* Website: http://localhost:5173
* Backend health check: http://localhost:4000/api/health  (shows `"status":"ok"`)
* Deep check: http://localhost:4000/api/health/ready (`ready` when Supabase is reachable)

Stop with `Ctrl + C`.

## 10. Try it
1. Open the website → **Create an account** → verify via e-mail → sign in → create a workspace.
2. Want demo data and 3 ready accounts? `npm run seed:dev` (development only). Sign in as `ali@acme.test` / password `ChatWave-Demo-1!`.
3. Test chat with two people: use a normal window and a private/incognito window with a second account.

## 11. Make yourself platform operator (for `/platform`)
Register normally first, then:
```
npm run admin:create -- your@email.com
```
Open http://localhost:5173/platform.

## 12. Run the checks
```
npm test
npm run test:rls
npm run build
```
Paste any failures to me and I will fix them.

## Troubleshooting
| Problem | Fix |
|---|---|
| "ChatWave is not configured yet" page | `frontend/.env` missing or empty → redo step 7, restart `npm run dev` |
| `npm` not recognised | Close and reopen VS Code after installing Node |
| `--env-file-if-exists` unknown option | Node too old → install Node 22 LTS |
| Port 5173/4000 in use | Close the other program, or change `PORT` in `backend/.env` (and `VITE_API_URL`) |
| "Cannot reach the ChatWave server" | Backend not running / wrong `VITE_API_URL` |
| Sign-up e-mail never arrives | Supabase's built-in sender is rate limited — wait, check spam, or disable Confirm email for local tests |
| Invitation doesn't show for invitee | They must sign in with exactly the invited e-mail (then open *Create or join a workspace* in the workspace menu) |
| CORS error in browser | `FRONTEND_URL` in `backend/.env` must equal the browser address |
| SQL error "already exists" | You ran a migration twice; use a fresh project or drop the schema objects first |
