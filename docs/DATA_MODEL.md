# Phase 1 Data Model

**Status:** Reflects the current application schema in `src/lib/sqlite.ts`. Runtime migration and constraint behaviour still require verification.

## Tables

| Table | Purpose | Key relationships |
|---|---|---|
| `users` | Application identities, password hashes, email verification and account status | Primary key `id`; unique case-insensitive email |
| `sessions` | Hashed opaque session tokens and expiry/last-seen timestamps | `user_id` references users |
| `companies` | Company profile and lifecycle status | Primary key `id` |
| `company_memberships` | User-to-company role and active/suspended state | Composite primary key `company_id,user_id` |
| `company_security_state` | Company lifecycle and active Owner count | One row per company |
| `invitations` | Email-bound, expiring invitation token hashes and lifecycle timestamps | Company and creator references |
| `audit_logs` | Security-sensitive company and membership activity | Company and optional actor references |
| `email_verification_tokens` | One-time email verification token hashes | One row per user |
| `login_attempts` | Per-normalized-email login throttling state | Keyed by email hash |

## Integrity rules

- Membership is unique per company/user pair.
- Membership role is OWNER, ADMIN or MEMBER.
- Invitation role is ADMIN or MEMBER; invitations cannot grant ownership.
- Invitation token hashes are unique; raw tokens are returned only at creation/acceptance boundaries and are not stored.
- Company creation and initial Owner assignment occur in one transaction.
- Membership acceptance and invitation consumption occur in one transaction.
- Owner-count updates and Owner membership changes occur in one transaction.
- An active company must retain at least one active Owner.
- Company operations derive identity from a verified session and check active membership.

## Relationship enforcement

Turso remote statements use separate logical connections, while SQLite foreign-key enforcement is connection-scoped and disabled by default. The current schema therefore uses database triggers to reject inserts that reference missing users or companies, rather than relying on foreign-key PRAGMA state. User/company deletion and cascade deletion are not implemented. Primary keys, unique constraints and CHECK constraints remain in the schema.

## Storage

The schema is used through the asynchronous `@libsql/client` API. Local development may use a SQLite file. Production uses remote Turso libSQL so the live database does not depend on Netlify's ephemeral filesystem.

No live Turso database has been provisioned. No schema has been applied to a remote database.
