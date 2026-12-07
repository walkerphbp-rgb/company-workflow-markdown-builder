# Tenant Isolation and Authentication Security

**Status:** Current Phase 1 security contract. Source implementation is committed; runtime verification remains outstanding.

## 1. Identity and sessions

- The application owns email/password authentication.
- Passwords use Node.js scrypt; plaintext passwords are never stored.
- Sessions use cryptographically random opaque tokens.
- Only SHA-256 session-token hashes are stored in the database.
- Session cookies are HttpOnly, SameSite=Lax, Secure in production and scoped to the root path.
- Every protected operation derives the user from the server-side session. Client-supplied user IDs and roles are never authoritative.
- Email verification is required before company creation and invitation use.

## 2. Tenant authorization

A company ID is a tenant selector, not proof of access. Every company-scoped operation must:
1. Resolve the current user from the verified session.
2. Load that user's active membership for the requested company.
3. Confirm that the company is active.
4. Derive the role from the stored membership.
5. Enforce the role/action rules before reading or changing company data.

No membership or inactive membership means deny. Do not silently choose a default company or reuse identity/tenant context between requests.

## 3. Role boundaries

- Owner: read/edit company profile; invite Admin and Member; manage membership through protected Owner-only operations.
- Admin: read/edit company profile; invite/revoke Member invitations only.
- Member: read company profile; cannot invite, revoke, change roles or remove members.

Invitation acceptance requires an authenticated user with verified email matching the invitation's normalized email. The role comes from the stored invitation, never from client input.

## 4. Owner integrity

Multiple Owners are permitted. An active company must retain at least one active Owner.

Company creation and initial Owner assignment are atomic. Owner demotion/removal and membership changes execute inside a write transaction. The stored `company_security_state.owner_count` is updated in the same transaction. Any operation that would leave zero active Owners is rejected.

## 5. Invitation and token security

- Generate 32 cryptographically random bytes.
- Store only the SHA-256 token hash.
- Expire invitations after seven days.
- Normalize email by trimming and lowercasing.
- Acceptance is one-time and requires email match.
- Invitation tokens are delivered in URL fragments, not query parameters.
- Never log or persist raw invitation tokens.

## 6. Storage and secrets

Production data is stored in Turso, not on Netlify's ephemeral filesystem. `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are server-only environment variables. Local development can use a local SQLite file.

Do not commit database files, session secrets, database credentials or backup keys. Do not expose secrets to client bundles, responses or logs.

## 7. Verification requirements

Before release, verify valid/invalid/expired sessions, cross-tenant denial, role permissions, invitation expiry/email binding, duplicate acceptance, transactional rollback, concurrent Owner changes and secret exposure. Tests not run must remain marked NOT RUN.
