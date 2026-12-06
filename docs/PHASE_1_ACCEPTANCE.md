# Phase 1 Scope and Acceptance Criteria

**Status:** Appwrite architecture adaptation — draft for owner review. The approved Phase 1 product scope and Owner/Admin/Member permission baseline are retained. The target design uses Appwrite Auth and TablesDB exclusively. This document does not authorize account creation, project provisioning, service configuration, application implementation, or deployment.

## 1. Product intent

The wider product concept is to let users create company profiles and organisational context, define workflows, and generate Markdown documentation. Phase 1 deliberately establishes only the secure company-profile and membership foundation.

## 2. Approved Phase 1 feature scope

Phase 1 includes:
- create, view and edit a company profile;
- required company name;
- optional company description;
- optional industry;
- authenticated company membership;
- fixed company-scoped roles: Owner, Admin and Member;
- invitation-based membership onboarding;
- role-based permissions in section 4;
- tenant isolation through Appwrite TablesDB Row Security/row permissions plus server-side authorization;
- atomic company creation and initial Owner assignment;
- transactional protection of the last-Owner invariant.

## 3. Explicit Phase 1 exclusions

Deferred and must not be implemented in Phase 1:
- departments or teams;
- organisational roles and responsibilities;
- company policies;
- workflow definitions, workflow steps and execution;
- workflow approvals, exceptions and escalations;
- Markdown generation, editing, preview and export;
- document library and version history;
- GitHub integration for company, workflow or document content.

Do not add schema tables, UI, APIs or integrations for deferred capabilities speculatively.

## 4. Approved role and permission matrix

All permissions are company-scoped.

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View core company profile | Allow | Allow | Allow |
| Edit company name, description and industry | Allow | Allow | Deny |
| Create Member invitation | Allow | Allow | Deny |
| Create Admin invitation | Allow | Deny | Deny |
| Revoke Member invitation | Allow | Allow | Deny |
| Revoke Admin invitation | Allow | Deny | Deny |
| Change roles, remove members or manage Owners | Owner authority, only through explicitly protected operations | Deny | Deny |
| Deferred features in section 3 | Out of Phase 1 | Out of Phase 1 | Out of Phase 1 |

Owner, Admin and Member are application access roles, not organisational job titles. Admin cannot change roles, remove members or manage Owners. Member is read-only for the core profile and cannot manage invitations.

## 5. Fixed architecture and security acceptance gates

### A. Stack and boundaries

- Next.js and TypeScript are the approved application stack.
- Appwrite Auth is the sole target authentication provider.
- Appwrite Cloud TablesDB is the application database.
- Appwrite Table/Row Security and row permissions, supplemented by server-side checks, enforce tenant access.
- Backblaze B2 is the separately governed destination for document exports and encrypted database backups.
- GitHub Actions is the approved CI platform; workflows are added only after checks and execution context are specified.
- Target operating cost is $0. No upgrade, paid service or overage is approved.
- Use Appwrite Auth and TablesDB only; do not add another authentication provider, database, or provider-specific client/migration layer.

### B. Appwrite authentication and company context

- Protected requests require a verified Appwrite Auth session.
- Server derives identity from the verified session; client-supplied user IDs are ignored/rejected.
- X-Company-Id is request-scoped company selection only.
- Selected company is validated against the authenticated user's active membership and role.
- Pending invitations do not constitute membership or grant data access.
- Missing/invalid authentication, company context, membership or permission fails closed.
- API keys are server-only. API-key-authenticated requests can bypass Appwrite resource permissions, so every privileged operation must independently authorize the verified user and selected company.

### C. TablesDB tenant isolation

- Row Security is enabled for every company-owned table.
- Access is default-deny.
- Broad table-level permissions are avoided because table and row permissions are additive.
- Row permissions are company-scoped and reconciled after membership/role changes.
- Direct cross-tenant reads and writes are denied.
- Application checks do not replace TablesDB permissions.
- Invitation hashes, invitation slots and security-state records are not exposed to ordinary clients.

### D. Company and Owner integrity

- Company creation and initial Owner assignment are atomic.
- Multiple Owners are supported.
- An active company cannot be left without an Owner.
- Appwrite transaction conflict handling, not pessimistic database row locking, is the basis for the adapted design.
- Proposed company security-state guard row is updated with ownership mutations.
- Concurrent last-Owner and ownership-transfer tests must demonstrate the invariant before release.

### E. Membership invitations — Gate 2

- Seven-day application invitation expiry.
- Email normalization: trim and lowercase.
- Acceptance requires authenticated Appwrite user with verified email matching invitation email.
- Owner may invite Admin or Member; Admin may invite Member only; Member cannot invite.
- Invitation never grants Owner.
- At most one pending invitation per company/normalized email.
- Active members cannot be invited.
- Re-invitation invalidates the previous pending token and issues a new one.
- Generate 32 cryptographically random bytes; store SHA-256 hash only.
- States: PENDING, ACCEPTED, REVOKED, EXPIRED.
- Acceptance/revocation/expiry and membership creation must use transaction-safe operations.
- Invitation role comes from the stored record, never client input.
- Manual delivery is the $0 proposal: display one-time copyable link for inviter to send using an existing email service. Inviter verifies recipient address. Token is in URL fragment, not query string; reject missing/empty/malformed token; clear fragment from browser history after capture; keep token in memory only; do not log raw URL/token or pass token through auth redirects.

Expiry state rule: a row can remain PENDING after expires_at until an authorized operation transitions it to EXPIRED. Acceptance rejects it at or after expires_at regardless of stored status. Re-issuance transitions an expired pending row before replacement.

The Appwrite adaptation proposes a deterministic company/email invitation slot and transactionally updates it with invitation records. Unique-index support and race guarantees remain OPEN — NOT VERIFIED.

### F. Secure engineering

- No secrets or privileged credentials are committed or exposed to client code.
- Inputs are validated.
- Security-sensitive data is not written to logs.
- Tests cover authentication, role permissions, cross-tenant access, invitation handling, onboarding rollback, permission reconciliation and Owner concurrency.
- Tests not run are marked NOT RUN, never PASS.

## 6. Required verification evidence before release

Provide evidence for:
- valid Appwrite authentication and denied invalid/expired-session cases;
- company-context and membership authorization;
- Owner/Admin/Member permission outcomes;
- TablesDB Row Security enforcement for every company-owned table and CRUD operation in scope;
- negative cross-tenant tests using direct SDK and application routes;
- table-level/row-level permission interactions;
- invitation access denial, verified-email binding, role integrity, expiry and re-invitation;
- atomic invitation acceptance/revocation and duplicate prevention;
- atomic company/initial-Owner creation and rollback;
- multiple-Owner behaviour and concurrent last-Owner protection;
- permission revocation after membership/role changes;
- API-key bypass tests and proof no key is exposed to client;
- agreed unit/integration/security tests;
- GitHub Actions run results for approved checks;
- dependency/security review.

A test not run is NOT RUN, not PASS. Planned policy is not evidence that it exists or works.

## 7. Adapted technical design and verification gates

The following must be resolved before build approval:

1. Exact TablesDB tables, column types, nullability, indexes and same-tenant relationships.
2. Invitation data model, deterministic invitation slot, lifecycle and transaction race behaviour.
3. Exact Owner operations, transaction boundaries, shared guard-row pattern and conflict/retry handling.
4. Appwrite Auth session verification and request-scoped server SDK strategy.
5. Exact table/row permissions, Row Security settings, permission reconciliation and privileged API-key boundaries.
6. Deletion, retention, backup and restore behaviour.
7. Audit requirements, error handling, rate limiting and acceptance-test/CI definitions.

### Appwrite platform verification — OPEN

The following are specifically OPEN — NOT VERIFIED and require an isolated real Appwrite project before implementation:
- TablesDB unique-index and compound-key behaviour for membership and invitation slots.
- Simultaneous invitation creation/re-issuance and acceptance/revocation outcomes.
- Shared security-state guard effectiveness for concurrent last-Owner removal and ownership transfer.
- Permission reconciliation after role change or membership removal.
- Transaction rollback, commit conflict and safe retry behaviour.
- Exact API-key scopes and bypass effects.

No Appwrite account/project has been created and no real-project tests have been run.

## 8. Gate 6 — backup and data-retention design

Backblaze B2 remains the separate governed store for encrypted backups and document exports. The approved design targets remain:
- latest 7 daily and 4 weekly restore points;
- no default monthly archive;
- encryption before upload;
- dedicated future backup bucket and separate access/retention policy;
- lifecycle deletion disabled until backup integrity and restore tests pass;
- Object Lock not enabled initially;
- RPO up to 24 hours and RTO within 1 business day;
- quarterly restore tests and tests after material backup changes.

These are design targets, not an operational backup system or guaranteed service levels. Existing B2 files must remain untouched. The Appwrite database export and restore method, consistency guarantees, encryption/key handling and restore process must be proven before any backup implementation. No B2 bucket, credentials, lifecycle rules, upload jobs or restore process are configured by this design.

## 9. $0 operating-cost and availability boundary

The design targets Appwrite Cloud Free. Published allowances are subject to change and must be rechecked before provisioning. The currently recorded Free plan includes 75,000 monthly active users, 2 GB storage, 5 GB bandwidth, 750,000 executions, one database, one bucket and two functions.

Free projects can pause after seven consecutive days without development activity. Stored data is retained, but the project becomes unavailable until resumed in the Console and background processes stop while paused. Do not assume runtime traffic alone prevents a pause. Treat a pause as service unavailability, not data loss. Do not upgrade automatically. Continuous availability cannot be guaranteed under this Free-tier design.

Backblaze B2's free allowance is limited and usage-dependent. Monitor stored data, download/egress and transaction costs. No paid overage or upgrade is authorized. If the $0 boundary cannot be maintained, stop and request owner direction rather than incur charges.

## 10. Explicitly out of scope for this documentation milestone

- Application source code or UI;
- Appwrite account/project creation or configuration;
- TablesDB table/permission creation;
- database migrations or data changes;
- API keys, secrets or live service access;
- Backblaze B2 bucket/configuration or backup transfers;
- CI workflow implementation or deployment;
- paid services, upgrades or new infrastructure;
- deferred product capabilities listed in section 3.

## 11. Authorization boundary

The current authorization permits editing the five specification documents for Appwrite architecture adaptation. It does not authorize account creation, project provisioning, B2 configuration, application code, database/table/permission implementation, credentials, CI implementation, deployment, or paid services. A separate explicit owner authorization is required for each implementation stage.
## 12. Expanded Appwrite verification and concurrency acceptance

All tests below are required before release. They are test specifications only; none is represented as executed. Platform-specific tests require an isolated Appwrite test project, which may be created or used only after separate explicit owner authorization.

### Authentication, tenant and permission tests
- Verify server-side Appwrite session validation for valid, missing, malformed, expired and invalid sessions.
- Verify the caller identity is derived from the verified session, not a supplied user ID or role.
- Verify X-Company-Id is checked against the caller's active membership on every protected operation.
- Verify cross-company reads and writes fail through both application routes and direct client SDK calls.
- Verify table-level and row-level grants together do not widen access unexpectedly.
- Verify Owner, Admin and Member positive and negative operations against the role matrix.
- Verify role downgrade and membership removal revoke all obsolete row permissions, including when a multi-row reconciliation operation fails partway.
- Verify a privileged API-key operation independently authorizes the verified caller and selected company; verify no key is exposed to client assets, repository, logs or error responses.
- Verify invitation hashes, invitation slots and security-state records are not exposed to ordinary clients.

### Invitation and transaction race tests
- Two simultaneous invitation creations for the same company/normalized email result in at most one active PENDING invitation.
- Concurrent reissue, acceptance and revocation produce one consistent terminal state; a revoked or superseded token cannot create membership.
- Two simultaneous acceptances of one token produce at most one membership.
- Acceptance before expires_at may succeed; acceptance at or after expires_at is rejected.
- An injected failure during acceptance rolls back both invitation-state and membership changes.
- Duplicate membership creation is rejected safely.
- Unknown commit/timeout outcomes are re-read and handled idempotently; no blind stale-transaction retry is allowed.

### Company creation and Owner concurrency tests
- Failure during company creation/initial Owner assignment does not leave an active ownerless company.
- Concurrent last-Owner removal or demotion cannot leave zero active Owners.
- Concurrent ownership transfers cannot leave zero active Owners or use stale Owner counts.
- On conflict, the operation re-reads current state, rechecks authority and invariant, and performs only a bounded retry.
- Failed commits/rollback leave no partial membership or security-state mutation.

### Evidence record
For each test, retain the test case identifier, isolated test setup, expected result, observed result, pass/fail/not-run status, and relevant sanitized transaction/row references. Do not record raw invitation tokens, API keys, session secrets or personal data unnecessarily. A test not run is NOT RUN, never PASS.

## 13. Separate Appwrite test-project authorization gate

The test project required for empirical Appwrite verification is not authorized by this documentation amendment. Creating or using an Appwrite account/project requires separate explicit owner authorization before any provisioning or test access. Until that authorization is granted and tests are actually run, platform-specific transaction, permission, session and concurrency guarantees remain OPEN — NOT VERIFIED.

## 14. Cost and availability verification clarification

Before any future provisioning, recheck the then-current Appwrite Free quotas, inactivity pause/restore behaviour, and Backblaze B2 storage, transaction and download/egress limits against the actual planned workload. Do not assume that the B2 free allowance covers the proposed backup/export volume. No paid overage or upgrade is permitted under the $0 target. If projected or actual usage would incur a charge, stop and request owner direction; do not automatically upgrade or continue paid usage.
