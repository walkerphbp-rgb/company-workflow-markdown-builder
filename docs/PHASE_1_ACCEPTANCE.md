# Phase 1 Scope and Acceptance Criteria

**Status:** Current product scope and architecture. Implementation verification is outstanding.

## Included

- Next.js + TypeScript application hosted on Netlify.
- Durable production database through Turso-hosted SQLite-compatible libSQL.
- Local development using SQLite through the same asynchronous database client.
- Application-owned email/password authentication and sessions.
- Company profile create/view/edit.
- Tenant isolation.
- Owner/Admin/Member roles.
- Email-bound invitations.
- Last-Owner protection.
- Lifecycle/security state and audit logging.
- Backblaze B2 reserved for encrypted backups, not live database storage.

## Deferred

- Departments and teams.
- Organisational roles and responsibilities.
- Workflow definitions, execution, approvals and escalations.
- Markdown generation, editing, preview and export.
- Document library and version history.
- GitHub content integration.
- Automated B2 backups and production email delivery.

## Fixed architecture

Appwrite, Supabase, PostgreSQL and Render are not part of the selected architecture. Netlify remains the hosting target. Turso is the proposed durable remote database. The $0 target remains in force.

## Acceptance requirements

- Production fails closed without Turso database URL and authentication token.
- No database credentials are exposed to client bundles or committed to Git.
- All database calls use the asynchronous database client.
- Authentication derives identity from a verified opaque session.
- Every company operation checks active membership and stored role.
- Invitation acceptance checks verified email and consumes the token atomically.
- Company creation and initial Owner assignment are atomic.
- Last active Owner cannot be removed or demoted.
- Audit events are written for security-sensitive membership operations.
- Typecheck, tests and production build pass in CI.
- Remote Turso connectivity and Netlify deployment are tested only after separate infrastructure authorization.

## Current verification status

The code migration has been committed. Typecheck, automated tests, production build, local SQLite runtime, remote Turso connection and Netlify deployment have not yet been verified. No live database, Netlify configuration, B2 resource or paid service has been created or changed.
