# Project instructions

## Approved product and stack

Build the Company Profiles & Workflow-to-Markdown Builder within Phase 1 scope.

- Next.js App Router + TypeScript.
- Netlify hosts the application.
- Self-managed SQLite-compatible database: local SQLite file for local development, remote Turso libSQL for production.
- Use the asynchronous `@libsql/client` API for all database operations.
- Local authentication, sessions, company memberships and invitations remain implemented in the application.
- Backblaze B2 is reserved for separately governed encrypted backups.
- Appwrite and Supabase have been removed. Do not reintroduce Appwrite, Supabase or PostgreSQL.

## Security requirements

- Authenticate every protected request using a server-verified opaque session stored hashed in the database.
- Passwords must be stored using a strong password KDF; never store plaintext passwords.
- Use HttpOnly, Secure-in-production, SameSite cookies.
- Derive user identity from the session; never trust a request-supplied user ID.
- Every company operation must verify active membership and role.
- Owner may invite Admin and Member; Admin may invite Member only; Member cannot invite.
- Invitation acceptance requires a verified account and matching email.
- Last active Owner must never be removed or demoted. Enforce transactionally.
- Keep audit records for security-sensitive company and membership changes.
- Keep database credentials and secrets out of Git and client bundles.
- Do not claim tests, build, deployment or security properties passed unless actually executed.

## Storage and deployment

- Netlify's function filesystem is not the production database.
- Production requires `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` as server-only Netlify environment variables.
- Local development may use `SQLITE_DATABASE_PATH` when Turso variables are absent.
- Do not create or modify a live Turso database, configure Netlify, deploy, or perform B2 operations without separate explicit owner authorization.
- Do not perform B2 operations until a separately approved encrypted-backup implementation exists.

## Working approach

Prefer the smallest correct implementation. Build and test rather than repeatedly re-reviewing settled decisions. No paid services, production changes, deployment or work outside Phase 1 without separate owner authorization.

## Phase 1 boundaries

Included: authentication, company profile create/view/edit, tenant isolation, Owner/Admin/Member roles, invitations, last-Owner safeguards, lifecycle/security state and audit.

Deferred: departments, workflows, Markdown generation/export, document library/version history and GitHub content integration.
