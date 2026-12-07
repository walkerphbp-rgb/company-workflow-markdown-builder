# Company Profiles & Workflow-to-Markdown Builder

Phase 1 company workspace built with Next.js, TypeScript and a self-managed SQLite-compatible database.

## Current backend

- **Hosting:** Netlify hosts the Next.js application and server-side route handlers.
- **Production database:** Turso-hosted libSQL, accessed through the official `@libsql/client` driver. libSQL is SQLite-compatible and provides durable remote storage independent of Netlify's ephemeral function filesystem.
- **Local development:** the same driver can use a local SQLite file when `TURSO_DATABASE_URL` is not set.
- **Authentication:** local email/password accounts using Node.js scrypt password hashing, random opaque sessions, SHA-256 session-token storage and HttpOnly cookies.
- **Tenant model:** companies and explicit company memberships; every company operation derives the user from the verified server session.
- **Roles:** Owner, Admin and Member. Owners can invite Admins and Members; Admins can invite Members only. Owner-only role changes and transactional last-Owner protection are implemented.
- **Invitations:** one-time random tokens stored as hashes, seven-day expiry, email match and verified-account requirement. Invitation URLs carry the token in the URL fragment.
- **Audit:** company creation/profile changes, invitations and membership changes are recorded.
- **Backups:** Backblaze B2 remains reserved for a separately designed encrypted backup process. No B2 integration or operation has been performed.

Appwrite has been removed from the application code and dependencies. Supabase and PostgreSQL are not used.

## Environment

Production requires these Netlify environment variables:

- `TURSO_DATABASE_URL` — Turso database URL.
- `TURSO_AUTH_TOKEN` — database access token.

Do not commit either value. The application fails closed in production if the remote database URL or token is missing.

For local development, leave the Turso variables unset and set `SQLITE_DATABASE_PATH=./data/company-workflow.sqlite`.

## Local development

Requires Node.js 22.13 or later.

1. Copy `.env.example` to `.env.local`.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open http://localhost:3000/register to create a local development account.
5. The development registration response provides a one-time verification link. Verify the email, then sign in.

Production account registration is deliberately disabled until an email-delivery provider is configured. Do not expose development verification links in a production environment.

## Database

The schema is initialized automatically on first server-side database access. It includes users, sessions, companies, memberships, lifecycle/security state, invitations, audit logs, verification tokens and login throttling. Schema creation is issued as an atomic write batch. Because Turso's remote statement API creates a separate logical connection per statement and foreign-key enforcement is connection-scoped/off by default, parent-record existence is guarded by database triggers; the application does not rely on SQLite foreign-key PRAGMA state. User/company deletion and cascade deletion are not implemented.

Production database operations are asynchronous and use the remote Turso database. The local SQLite file is only a development fallback; it is not used by Netlify production functions.

## Commands

- `npm run dev` — local development
- `npm run typecheck` — TypeScript check
- `npm test` — validation tests
- `npm run build` — production build

## Verification status

The Turso adapter and asynchronous database migration have been committed, but this environment does not provide a Node.js shell or application runtime. Dependency installation, typecheck, tests, build, browser flows, remote Turso connectivity and database runtime behaviour have **not** been executed here. No Turso database or token, Netlify environment variable, production deployment, paid service or B2 operation has been created or changed.

## Deferred

Department/ICM modelling, workflow authoring, Markdown generation/export, document library/version history, GitHub content integration, automated B2 backups and production email delivery remain outside this implementation slice.
