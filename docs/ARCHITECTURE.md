# Phase 1 Architecture

**Status:** Appwrite architecture adaptation — design draft for owner review. This document defines the Appwrite-based target architecture. It does not authorise account creation, project provisioning, repository changes beyond this approved documentation task, application implementation, service configuration, credentials, deployment, or paid services.

## 1. Product boundary

The product is a multi-tenant Company Profiles & Workflow-to-Markdown Builder. The wider concept includes company profiles and organisational context, workflow definitions, Markdown authoring/export, a document library/version history, and optional GitHub integration.

**Phase 1 only:** secure company profiles, authenticated company membership, Owner/Admin/Member roles, invitation onboarding, tenant isolation, and Owner integrity safeguards. Departments, teams, organisational roles/responsibilities, policies, workflows, Markdown generation, document library/version history, and GitHub integration remain deferred.

## 2. Approved target architecture

| Concern | Approved design |
|---|---|
| Web application | Next.js |
| Language | TypeScript |
| Authentication | Appwrite Auth |
| Application database | Appwrite Cloud TablesDB |
| Database access control | TablesDB table permissions and row permissions, with Row Security enabled |
| Server-side operations | Next.js server routes/server-only modules; narrowly scoped Appwrite server SDK operations |
| File exports and governed backups | Backblaze B2, separate from Appwrite database/file storage |
| CI | GitHub Actions |
| Cost boundary | $0 operating-cost target; no upgrades or paid services |

The target architecture uses Appwrite Auth and TablesDB exclusively for authentication and application data. Do not introduce a second authentication provider or database.

Netlify Free is not an approved hosting decision in this document. Hosting and deployment topology remain open and require separate review. Appwrite Cloud Free has usage limits and inactivity-pause behaviour described below.

## 3. Authentication and request identity

Appwrite Auth is the sole planned authentication system. Protected server requests must validate the caller's Appwrite session using a server-side, request-scoped Appwrite client and obtain the authenticated Appwrite user ID from the verified session context.

Requirements:
- Never accept a client-supplied user ID as proof of identity.
- Require email verification where the operation depends on verified email, including invitation acceptance.
- Do not create a parallel password store.
- Do not use a shared mutable user-session client across concurrent requests.
- Keep Appwrite API keys server-side only. Never expose them in browser bundles, public environment variables, source control, logs, error responses, or generated documents.
- Prefer user-session/JWT-scoped access for ordinary user operations.
- Any privileged server operation must have a narrow purpose, server-side authorization checks, and explicit audit/error handling.

Appwrite API-key-authenticated server requests can bypass normal resource permissions. They must therefore be treated as privileged operations, not as a general replacement for user-scoped access. Exact SDK verification calls, session/JWT handling, issuer/audience expectations where applicable, and server-client construction remain open verification items before implementation.

## 4. Company context and tenant isolation

The request header X-Company-Id remains a request-scoped company selector only. It is untrusted input and never proves membership, role, or permission.

For each protected company-scoped request:
1. Validate the Appwrite user session server-side.
2. Derive the authenticated Appwrite user ID from the verified session.
3. Validate the X-Company-Id value and load the requested company context.
4. Retrieve the caller's membership for that company.
5. Reject absent, inactive, or ambiguous membership.
6. Obtain the role from the authoritative membership record, not from request input.
7. Authorize the requested action against the approved RBAC matrix.
8. Perform the operation using a user-scoped permission-preserving path where possible; use privileged server access only for narrowly defined operations with equivalent explicit checks.

Never silently select a default company or reuse company context from another request. Context must not leak across concurrent requests.

## 5. TablesDB permission model

Appwrite TablesDB uses its own table/row permission and transaction model; do not assume relational SQL or row-level policy semantics.

Design requirements:
- Enable Row Security on every company-owned table.
- Use default-deny access.
- Avoid broad table-level grants that unintentionally grant access to all rows.
- Use company-scoped row permissions for authorized access.
- Do not grant public/anyone access to company records.
- Keep invitation token hashes and sensitive security state inaccessible to ordinary clients.
- Independently check membership and role in server operations.
- Reconcile row permissions whenever membership is created, deactivated, or changes role.

Appwrite table-level and row-level grants are additive. A broad table permission can therefore undermine intended row restrictions. The exact permission expressions, SDK operations, role mapping, and permission-reconciliation strategy must be verified before implementation.

## 6. Transactions and Owner integrity

Appwrite TablesDB transactions stage multiple operations and apply them atomically at commit. Appwrite documents conflict detection when affected rows have changed externally. This is optimistic conflict detection, not pessimistic row locking, and must not be described as equivalent to a database row lock.

Company creation and initial Owner assignment must be atomic. An active company must retain at least one active Owner; multiple Owners are allowed.

The adapted design proposes a company-scoped security-state guard row. Every operation that can remove, demote, or transfer ownership must update this shared row in the same transaction as the membership changes. This is a concurrency-control hypothesis, not a verified guarantee. The exact transaction read/write pattern, conflict behaviour, retry-and-revalidation logic, and rollback behaviour require real-project tests before implementation approval.

## 7. Invitation lifecycle

The approved Gate 2 rules are retained and adapted to TablesDB:
- Seven-day expiry.
- Email normalization by trimming and lowercasing.
- Acceptance requires an authenticated Appwrite user with verified email matching the stored normalized invitation email.
- Owner may invite Admin or Member; Admin may invite Member only; Member cannot invite.
- Invitations cannot grant Owner.
- One active pending invitation per company and normalized email.
- Re-invitation invalidates the previous pending invitation and creates a new token.
- Tokens contain 32 cryptographically random bytes; only SHA-256 token hashes are stored.
- States: PENDING, ACCEPTED, REVOKED, EXPIRED.
- Acceptance and revocation update shared invitation state transactionally; races must be tested.
- Membership uniqueness prevents duplicate company/user memberships.

Manual delivery is the proposed $0 path: display a copyable link once for the inviter to send using an existing email service. Use a URL fragment, not a query parameter; reject missing/empty/malformed tokens; remove the fragment from browser history after capturing it; keep the token in memory only; never log or persist the raw token. If authentication is required first, ask the recipient to reopen the original link after sign-in rather than carrying the token through authentication redirects. The inviter must verify the recipient address before sending.

Detailed adapted fields, slot design, permissions, and test requirements are in DATA_MODEL.md, TENANT_ISOLATION.md, RBAC.md, and PHASE_1_ACCEPTANCE.md.

## 8. Backblaze B2 storage and backup separation

Backblaze B2 is the separately governed destination for document exports and encrypted database backups. Appwrite's own database/file storage is not the governed backup archive.

The previously approved design targets remain: latest 7 daily and 4 weekly backups, no default monthly archive, encryption before upload, a dedicated future backup bucket and separate access/retention policy, lifecycle deletion disabled until integrity and restore tests pass, Object Lock not enabled initially, RPO up to 24 hours, RTO within 1 business day, and quarterly restore tests plus tests after material backup changes.

These are design targets, not an operational backup system or guaranteed service levels. Existing B2 files must remain untouched. No B2 bucket, credentials, lifecycle rules, upload jobs, or restore process may be configured under this documentation authorization.

## 9. Appwrite Free-tier operating constraint

The design targets Appwrite Cloud Free. Published Free-tier allowances are subject to change and must be rechecked before provisioning. The currently recorded plan includes 75,000 monthly active users, 2 GB storage, 5 GB bandwidth, 750,000 executions, one database, one bucket, and two functions.

Free projects can pause after seven consecutive days without development activity. Stored data is retained, but the project becomes unavailable until resumed through the Appwrite Console; background processes stop while paused. Do not assume runtime traffic alone prevents a pause. A pause must be treated as service unavailability, not data loss. Do not upgrade automatically to avoid a pause. Continuous production availability cannot be guaranteed under this Free-tier design.

## 10. Planned logical repository boundaries

- src/app/: Next.js route and page composition
- src/components/: reusable presentation components
- src/lib/auth/: server-side Appwrite authentication and identity helpers
- src/lib/appwrite/: server/client SDK construction and TablesDB access
- src/lib/tenancy/: request-scoped company context and membership checks
- src/types/: shared TypeScript types
- tests/: unit, integration, permission, transaction and security tests
- .github/workflows/: CI checks

These are planned boundaries, not evidence that the modules exist. No legacy database-provider directory or migration path is part of the target design. Keep server-only security logic and API keys out of client bundles.

## 11. Decisions and verification gates before build

The following remain OPEN — NOT VERIFIED:
1. TablesDB unique-index behaviour for the exact membership and invitation-slot keys.
2. Whether invitation-slot and invitation-record updates provide the required duplicate, expiry, acceptance/revocation and re-invitation race guarantees.
3. Whether a shared company security-state guard reliably protects last-Owner removal, demotion and ownership transfer under concurrent transactions.
4. How row permissions are safely reconciled after membership and role changes, including avoiding stale grants.
5. Exact Appwrite Auth session verification and request-scoped SDK pattern.
6. Exact table/row permission definitions and server-side privileged-operation boundaries.
7. Real-project transaction rollback, conflict and retry behaviour.

These must be tested against an isolated real Appwrite project before implementation is authorized. No test is claimed as run.

## 12. Explicit authorization boundary

This document is design-only. The current authorization covers editing the five repository specification documents only. It does not authorize Appwrite account/project creation, B2 configuration, secrets, application code, schema/migration implementation, permission/function configuration, CI implementation, deployment, or paid services.
## 13. Amendment clarification — verification and authorization gates

The request flow in sections 3–5 is mandatory for every protected company operation: verify the request-scoped Appwrite session server-side; derive the caller identity only from that verified context; treat X-Company-Id as untrusted input; verify active membership and authoritative role; authorize the requested action; then perform the operation using the least-privileged suitable access path. A privileged API-key operation must repeat the caller, company, membership and action checks before accessing data.

Before any Appwrite provisioning, separately define and review:
- the exact server-side session-verification method and request-scoped SDK construction;
- the minimum API-key scopes required for each privileged operation;
- the resource-permission bypass implications of those scopes;
- the table/row grants for each company-owned and sensitive table;
- the permission reconciliation and failure-recovery procedure.

The following are required platform-test groups, not claims of completed testing: direct client SDK access versus server routes; table-level plus row-level additive grants; role downgrade and membership-removal revocation; invitation uniqueness and concurrent lifecycle operations; transaction rollback/conflict/retry; and concurrent last-Owner changes.

**Separate test-project authorization:** this documentation amendment does not authorize an Appwrite account or project. Any isolated Appwrite test project, including one used only for verification, requires separate explicit owner authorization before creation or use. Until then, all platform-specific results remain OPEN — NOT VERIFIED.

For Backblaze B2, do not assume that an advertised free allowance makes the planned backup/export workload free. Recheck current storage, transaction, download/egress and other applicable limits against the proposed workload before any provisioning. If the $0 boundary cannot be maintained, stop and request owner direction; do not enable paid overage or upgrade.
