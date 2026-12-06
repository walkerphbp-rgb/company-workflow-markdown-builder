# Phase 1 Logical Data Model

**Status:** Appwrite TablesDB design adaptation — draft for owner review. This defines the Appwrite TablesDB logical model. It is not an executable schema, table-creation instruction, or implementation authorization.

## 1. Modelling principles

1. A company is the tenant boundary.
2. Every company-owned record carries an explicit company relationship that cannot be reassigned across tenants by an untrusted client.
3. Appwrite Auth is the sole planned identity provider. The authenticated Appwrite user ID is the canonical identity.
4. Company membership is explicit; possession of a company ID is not membership.
5. Owner membership is explicit; multiple Owners are permitted.
6. Appwrite TablesDB Row Security and row permissions are the data-access layer, supplemented by mandatory server-side membership and role checks.
7. X-Company-Id is request-scoped context selection only; it never grants access.
8. Appwrite TablesDB has a distinct data and permission model. SQL types, foreign keys, partial indexes, database policies, triggers, and row-lock semantics must not be assumed to exist or behave identically.

## 2. Phase 1 product scope

Phase 1 includes:
- create, view, and edit a core company profile;
- required company name;
- optional company description;
- optional industry;
- authenticated company membership;
- company-scoped Owner, Admin and Member roles;
- invitation-based membership onboarding;
- tenant isolation and last-Owner safeguards.

Deferred: departments/teams; organisational roles/responsibilities; policies; workflow definitions/execution; approvals, exceptions and escalations; Markdown generation/editing/preview/export; document library/version history; GitHub integration. Do not add speculative tables for deferred capabilities.

## 3. Proposed TablesDB logical tables

### 3.1 companies

One row per tenant.

Logical attributes:
- stable document/row identifier;
- required company name;
- optional description;
- optional industry;
- created and updated timestamps.

Company archival/suspension and deletion are outside Phase 1. No company-deletion UI, account-deletion UI, or automatic cascade deletion is included. Retention and future deletion workflows must be separately designed.

A company must not be considered successfully created unless its initial Owner membership is also committed.

### 3.2 users_profile

Optional minimal application profile associated with an Appwrite Auth user ID. Do not duplicate authentication credentials or maintain a parallel password store. Decide whether this table is actually needed before implementation; avoid adding it merely by convention.

### 3.3 company_memberships

Associates one Appwrite user with one company.

Required conceptual attributes:
- company ID;
- Appwrite user ID;
- role: owner, admin, or member;
- active/inactive state;
- created and updated timestamps;
- optional traceability fields needed for membership lifecycle.

The intended uniqueness rule is one membership per (company_id, user_id), subject to confirming the supported TablesDB unique-index definition. If historical membership rows are later required, the active-membership model and uniqueness strategy must be revisited before implementation.

### 3.4 company_invitations

Represents a company-scoped offer to join. Pending invitations grant no company data access.

Proposed fields:
- invitation ID;
- company ID;
- normalized email;
- role, restricted to admin or member;
- token hash (SHA-256 only; never plaintext);
- status: PENDING, ACCEPTED, REVOKED, EXPIRED;
- expires_at and created_at;
- created_by Appwrite user ID;
- nullable accepted_by and accepted_at;
- nullable revoked_by and revoked_at.

The invitation role must never include owner. Acceptance assigns the role from the stored invitation record, never from client input.

### 3.5 company_invitation_slots

Proposed concurrency helper representing the single active invitation slot for a company and normalized email.

Use a deterministic, collision-resistant row ID derived from company ID plus normalized email, or another design with equivalent uniqueness guarantees. Store only the current active invitation reference and state needed to serialize logical issuance/re-issuance.

A time-dependent partial unique-index pattern cannot be copied directly into TablesDB. The exact deterministic ID encoding, collision assumptions, supported unique-index behaviour and transaction conflict semantics remain OPEN — NOT VERIFIED.

### 3.6 company_security_state

Proposed one-per-company guard record used by ownership-changing transactions. It contains a version/sequence or equivalent mutation marker. All operations that may alter Owner membership must update the same guard record in the same transaction as the membership changes.

This is a concurrency-control hypothesis. Appwrite transaction conflicts must be tested to establish that simultaneous ownership operations cannot both commit based on stale Owner counts.

## 4. Relationships and integrity rules

The logical relationships are:
- one company to many memberships;
- one Appwrite Auth user to zero or many company memberships;
- each membership belongs to exactly one company and one Appwrite user;
- one company to zero or many invitations;
- each invitation belongs to exactly one company;
- one company/email pair maps to at most one active invitation slot;
- one company has one security-state guard record.

Required behaviour:
- company creation and initial Owner membership are atomic;
- company-owned child records cannot reference another tenant's parent;
- membership uniqueness is enforced by a supported database constraint/index or a transaction-safe server operation, preferably both;
- pending invitations grant no data access;
- invitation acceptance cannot elevate role;
- an active company retains at least one Owner;
- deletion must not silently orphan or expose tenant data.

If TablesDB does not support a required relational constraint directly, the design must specify the transaction-safe server enforcement and the tests that prove it. Do not describe an application-only pre-check as a database constraint.

## 5. Invitation lifecycle and constraints

Approved Gate 2 rules:
- expiry is seven days from creation;
- normalize email using trim and lowercase;
- accept only for an authenticated Appwrite identity with verified email matching the stored normalized email;
- Owner may invite Admin or Member;
- Admin may invite Member only;
- Member cannot invite;
- invitation never grants Owner;
- at most one PENDING invitation per company/normalized email;
- active members cannot be invited;
- re-invitation invalidates the old pending token and creates a new token;
- token contains 32 cryptographically random bytes; persist SHA-256 hash only;
- invitation states are PENDING, ACCEPTED, REVOKED and EXPIRED.

A pending record may remain stored as PENDING after expires_at until an authorized operation transitions it to EXPIRED. Acceptance must reject it whenever current time is at or after expires_at, regardless of stored status. Re-issuance must transition an expired pending record before creating its replacement. The original created_at/expiry relationship remains valid; do not confuse expires_at > created_at with whether an invitation is currently live.

### Manual delivery

No app-side email provider is approved. The inviter receives a one-time copyable link and sends it through an existing email service. The inviter must verify the recipient address before sending.

Use a URL fragment, not a query parameter. Reject missing, empty or malformed tokens; remove the fragment from browser history after capture; keep the token in memory only; do not pass it through authentication redirects; do not log raw URLs or tokens. If the recipient must sign in first, require reopening the original link after sign-in.

### Token and invitation constraints

- token hash is unique;
- role is restricted to admin/member;
- status is restricted to the four states;
- expires_at is later than created_at;
- accepted state requires accepted_by and accepted_at;
- non-accepted states must not carry acceptance details;
- revoked state requires revoked_by and revoked_at;
- non-revoked states must not carry revocation details;
- accepted and revoked state details cannot coexist.

The exact Appwrite column types, required/null flags, unique indexes, ID format and supported compound indexes must be checked against current TablesDB capabilities before implementation.

## 6. Identity and deletion references

All user references use Appwrite Auth user IDs. Appwrite Auth identity lifecycle and deletion behaviour must be explicitly considered before any future account-deletion workflow.

Company deletion is not a Phase 1 feature. Do not assume cascade deletion. If future deletion is introduced, define explicit retention, audit, export and backup-expiry handling before implementing it. Existing Backblaze B2 objects must not be modified by this design task.

## 7. Tenant identifiers

X-Company-Id selects the company context for one request. It is not proof of membership. Validate it against the authenticated user's active membership on every protected request. Do not rely on UUID/document-ID unpredictability as authorization.

Avoid exposing internal identifiers in generated documents or logs unless required and approved.

## 8. TablesDB permissions and server enforcement

- Enable Row Security for every company-owned table.
- Use default-deny permissions.
- Avoid broad table-level grants because table and row permissions are additive.
- Grant row access only to the intended company members and operation scopes.
- Keep invitation token hashes, invitation slots and security-state records inaccessible to ordinary clients.
- Re-check membership and role in every server-side privileged operation.
- Reconcile row permissions after membership/role changes and test stale-permission revocation.
- API-key-authenticated server requests can bypass resource permissions; privileged keys remain server-only and must not be used as an unrestricted user-operation path.

Exact permissions and SDK calls remain OPEN — NOT VERIFIED.

## 9. Transaction and concurrency requirements

Appwrite TablesDB transactions stage multiple operations and commit atomically, with conflict detection when affected rows changed externally. This is not SQL row-locking semantics.

Required transaction designs:
- company + initial Owner creation;
- invitation slot + invitation creation/re-issuance;
- invitation + membership acceptance;
- invitation revocation;
- Owner removal/demotion/transfer using the company security-state guard.

For each operation define all rows read and written, conflict handling, re-read/revalidation, retry limits, rollback behaviour and idempotency. Never blindly retry a stale transaction. Real-project concurrency tests are mandatory before build approval.

## 10. Open design and verification items

OPEN — NOT VERIFIED:
1. TablesDB unique-index and compound-key behaviour for memberships and invitation slots.
2. Deterministic invitation-slot ID safety and simultaneous create/reissue behaviour.
3. Atomic acceptance/revocation and duplicate-membership protection under concurrent requests.
4. Shared guard-row effectiveness for last-Owner and ownership-transfer races.
5. Row-permission reconciliation after membership/role changes.
6. Exact Appwrite column/index/permission definitions and supported transaction operation set.
7. Auth identity verification and safe server SDK construction.

No Appwrite project has been created and no real-project test has been run. This document is a logical design only.
## 11. Required concurrency and integrity test cases

The following cases must be specified in the implementation test plan and executed against an isolated Appwrite test project only after separate explicit owner authorization to create/use that project. Until then, their status is OPEN — NOT VERIFIED; this list is not evidence that tests have run.

### Invitation slot and lifecycle
- Two simultaneous invitations for the same company and normalized email: at most one active PENDING invitation/slot may commit.
- Invitations for different companies with the same normalized email: each company remains independently scoped.
- Reissue while the previous invitation is PENDING and unexpired: the old token becomes unusable and only the replacement remains active.
- Reissue at or after expiry: the old record is transitioned appropriately before the replacement is committed.
- Acceptance immediately before expiry and at/after expiry: only an acceptance strictly before expires_at may succeed.
- Two simultaneous acceptances of one token: at most one membership and one ACCEPTED transition may commit.
- Acceptance racing revocation: exactly one terminal outcome may win; no membership may be created from a revoked invitation.
- Concurrent reissue racing acceptance/revocation: the final invitation slot and invitation states must be consistent.
- Duplicate membership creation: no second active membership for the same company/user may commit.
- Injected failure between staged invitation and membership operations: the transaction must roll back without a partial accepted invitation or orphan membership.
- Retried requests after timeout/unknown commit result: idempotency and re-read logic must prevent duplicate membership or token reuse.

### Company creation and Owner integrity
- Failure during initial Owner membership creation: company creation must not leave an ownerless active company.
- Two concurrent attempts to remove/demote the last Owner: neither may leave the company without an active Owner.
- Concurrent ownership transfers: the final committed state must retain at least one active Owner and must not authorize from stale Owner counts.
- Conflict/retry path: every retry re-reads membership and guard state and rechecks caller authority and the invariant; retries are bounded.
- Simulated rollback or failed commit: no partial membership/guard mutation may be treated as success.

For every case, record the test setup, competing operations, expected result, observed result, transaction/row identifiers with secrets removed, and whether rollback/retry occurred. A test not run is NOT RUN, never PASS.

### Separate authorization gate

Creating or using an Appwrite account/project for these tests is outside this documentation authorization. Obtain separate explicit owner authorization first. Do not use production credentials or production data.
