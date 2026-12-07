# Project instructions

## Approved product and stack

Build the Company Profiles & Workflow-to-Markdown Builder within Phase 1 scope.

- Next.js App Router + TypeScript.
- Self-managed SQLite using the Node.js runtime; database access is server-side only.
- Local authentication, sessions, company memberships and invitations are implemented in the application.
- Backblaze B2 is reserved for separately governed encrypted backups.
- Appwrite has been removed. Do not reintroduce Appwrite, Supabase or PostgreSQL.

## Security requirements

- Authenticate every protected request using a server-verified, opaque session stored hashed in SQLite.
- Passwords must be stored using a strong password KDF; never store plaintext passwords.
- Use HttpOnly, Secure-in-production, SameSite cookies.
- Derive user identity from the session; never trust a request-supplied user ID.
- Every company operation must verify active membership and role.
- Owner may invite Admin and Member; Admin may invite Member only; Member cannot invite.
- Invitation acceptance requires a verified account and matching email.
- Last active Owner must never be removed or demoted. Enforce transactionally.
- Keep audit records for security-sensitive company and membership changes.
- Keep database and secrets out of Git and client bundles.
- Do not claim tests, build, deployment or security properties passed unless actually executed.

## Storage and deployment

- SQLite requires a persistent filesystem path in production.
- Do not deploy the SQLite database on an ephemeral serverless filesystem such as standard Netlify functions.
- Do not perform B2 operations until a separately approved backup implementation exists.

## Working approach

Prefer the smallest correct implementation. Build and test rather than repeatedly re-reviewing settled decisions. No paid services, production changes, deployment or work outside Phase 1 without separate owner authorization.

## Phase 1 boundaries

Included: authentication, company profile create/view/edit, tenant isolation, Owner/Admin/Member roles, invitations, last-Owner safeguards, lifecycle/security state and audit.

Deferred: departments, workflows, Markdown generation/export, document library/version history and GitHub content integration.
