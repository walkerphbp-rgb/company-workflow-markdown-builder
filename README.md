# Company Profiles & Workflow-to-Markdown Builder

Phase 1 company workspace built with Next.js, TypeScript and a self-managed SQLite backend.

## Current backend

- **Application database:** SQLite through Node.js `node:sqlite`; all database access is server-side.
- **Authentication:** local email/password accounts using Node.js scrypt password hashing, random opaque sessions, SHA-256 session-token storage and HttpOnly cookies.
- **Tenant model:** companies and explicit company memberships; every company operation derives the user from the verified server session.
- **Roles:** Owner, Admin and Member. Owners can invite Admins and Members; Admins can invite Members only. Owner-only role changes and transactional last-Owner protection are implemented.
- **Invitations:** one-time random tokens stored as hashes, seven-day expiry, email match and verified-account requirement. Invitation URLs carry the token in the URL fragment.
- **Audit:** company creation/profile changes, invitations and membership changes are recorded.
- **Backups:** Backblaze B2 remains reserved for a separately designed encrypted backup process. No B2 integration or operation has been performed.

Appwrite has been removed from the application code and dependencies. Supabase and PostgreSQL are not used.

## Local development

Requires Node.js 22.5 or later.

1. Copy `.env.example` to `.env.local`.
2. Set `SQLITE_DATABASE_PATH=./data/company-workflow.sqlite`.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open http://localhost:3000/register to create a local development account.
6. The development registration response provides a one-time verification link. Verify the email, then sign in.

Production account registration is deliberately disabled until an email-delivery provider is configured. Do not expose development verification links in a production environment.

## Database

The schema is initialized automatically on first server-side database access. It includes users, sessions, companies, memberships, lifecycle/security state, invitations, audit logs, verification tokens and login throttling.

Keep the SQLite database on a persistent disk. Set `SQLITE_DATABASE_PATH` to the mounted persistent volume path in production. **Netlify's ordinary serverless filesystem is ephemeral and must not host this SQLite database.** No production host has been selected or deployed.

## Commands

- `npm run dev` — local development
- `npm run typecheck` — TypeScript check
- `npm test` — validation tests
- `npm run build` — production build

## Verification status

Repository changes have been committed, but this environment does not provide a Node.js shell or application runtime. Typecheck, tests, build, browser flows and SQLite runtime behaviour have **not** been executed here. No live database, production deployment, paid service or B2 operation has been created or changed.

## Deferred

Department/ICM modelling, workflow authoring, Markdown generation/export, document library/version history, GitHub content integration, automated B2 backups and production email delivery remain outside this implementation slice.
