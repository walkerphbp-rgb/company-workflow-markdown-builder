# Phase 1 Architecture

**Status:** Current architecture decision. Implementation is in progress; deployment and live infrastructure setup are not authorized.

## 1. Approved architecture

| Concern | Decision |
|---|---|
| Application | Next.js App Router + TypeScript |
| Hosting | Netlify |
| Production database | Turso-hosted libSQL, SQLite-compatible |
| Local development database | Local SQLite file through the same `@libsql/client` API |
| Authentication | Application-owned email/password authentication and sessions |
| Password hashing | Node.js scrypt |
| Session storage | Opaque random token; SHA-256 hash stored in database; HttpOnly cookie |
| Backups | Backblaze B2, encrypted before upload; separate future implementation |
| Cost | $0 target; no paid upgrade |

Appwrite and Supabase are removed. PostgreSQL and Render are not part of the approved architecture.

## 2. Netlify and durable database storage

Netlify hosts the Next.js application and server-side route handlers. The production database is remote Turso libSQL, not a file stored on Netlify's ephemeral function filesystem.

Production configuration uses server-only environment variables:
- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`

The application must fail closed in production if either value is missing. Do not expose either value to client-side code or commit credentials.

Local development may use `SQLITE_DATABASE_PATH` when Turso variables are absent. The same asynchronous client API is used for local and remote database operations.

## 3. Database access and transactions

All database operations use the asynchronous `@libsql/client` API. Do not use Node's synchronous `node:sqlite` API in application data modules.

The application initializes the schema server-side. Multi-step writes use explicit write transactions with commit/rollback. In particular:
- user plus email-verification-token creation;
- company plus initial Owner plus security-state plus audit creation;
- invitation creation and audit;
- invitation acceptance plus membership plus audit;
- invitation revocation and audit;
- role changes/removals plus owner-count update and audit;
- login throttling updates;
- email verification.

Schema changes must be backward-compatible or have an explicit migration plan. Do not run destructive migrations automatically.

## 4. Authentication and tenant isolation

The application owns user registration, password verification, sessions and membership management. Protected operations derive identity from the server-verified session. Never trust a client-supplied user ID or role.

Every company operation checks active membership and obtains the role from the database. Company IDs select the requested tenant; they do not prove membership. Company profile updates require Owner or Admin. Members are read-only.

## 5. Roles and invitations

- Owner may invite Admin and Member.
- Admin may invite Member only.
- Member cannot invite or revoke invitations.
- Invitations cannot grant Owner.
- Acceptance requires an authenticated, email-verified user whose email matches the invitation.
- Invitation tokens are random, one-time values; only SHA-256 hashes are stored.
- Invitations expire after seven days.
- Last active Owner cannot be removed or demoted.
- Ownership changes and owner-count updates must be atomic.

## 6. Backups

Backblaze B2 remains separate from the live database. Future backups must be encrypted before upload and use a dedicated bucket and restricted credentials. Retention targets are seven daily and four weekly restore points. No B2 credentials, bucket, upload job, lifecycle rule or restore process has been configured.

## 7. Deployment and authorization boundaries

No Turso database has been created or connected. No Netlify environment variables have been set and no deployment has been performed. Live infrastructure, paid services, production deployment and B2 operations require separate explicit owner authorization.

## 8. Verification status

The repository migration to the asynchronous Turso-compatible client is committed. Typecheck, tests, production build, local database runtime, remote Turso connectivity and Netlify deployment remain unverified until executed in CI or a controlled environment.
