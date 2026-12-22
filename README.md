# ChatWave

Multi-tenant real-time messaging SaaS. **React (JavaScript) + Vite · Node.js + Express (modular monolith) · Supabase (Auth, PostgreSQL + RLS, Realtime).** No TypeScript, no MongoDB.

> > **Status:** Core application structure, frontend, backend, Supabase authentication, and workspace creation have been implemented and tested locally. Some features, including invitation email delivery and real-time communication, still require configuration and end-to-end testing. See `PROJECT_STATUS.md` and `docs/TESTING.md` for details.

```
frontend/   React SPA (Figma-based UI)      backend/   Express API + scripts
supabase/   SQL migrations + seed            docs/      SRS traceability, architecture, setup …
```

## Quick start (details: `docs/SETUP_GUIDE.md`)

```
npm run install:all
# create Supabase project, run the 4 SQL migrations, copy .env.example files and fill them
npm run dev          # frontend :5173, backend :4000
npm test             # backend + frontend tests
npm run test:rls     # live multi-user authorization check
npm run build        # production frontend build
```

## Documentation

Requirements traceability · Figma inventory · Architecture · Database schema · API · Security · Testing · SoaML mapping · Setup · Deployment — all in `docs/`.

## Not included (SRS says later release / undecided)

Payment checkout (TBD-03), file attachments, per-message read receipts, voice/video, E2E encryption, public marketing/pricing page.

## Core Features

ChatWave is a multi-tenant real-time messaging application designed to help teams communicate and collaborate efficiently.

1. **User Authentication:** Users can create accounts and securely sign in to access the application.
2. **Workspace Management:** Users can create and manage their own workspaces.
3. **Team Collaboration:** Workspace owners can invite team members to collaborate within their workspace.
4. **Real-time Messaging:** Team members can communicate through real-time messaging.
5. **Role-Based Access Control:** Different user roles and permissions help manage access to workspace features.
6. **Technology Stack:** React, JavaScript, Node.js, Express.js, and Supabase.

## Technology Stack

- **Frontend:** React.js, JavaScript, Vite
- **Backend:** Node.js, Express.js
- **Database:** Supabase PostgreSQL
- **Authentication:** Supabase Auth
- **Real-time Services:** Supabase Realtime
- **Architecture:** Modular Monolithic Architecture
