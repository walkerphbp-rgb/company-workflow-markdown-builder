# Role-Based Access Control (RBAC)

**Status:** Appwrite RBAC design adaptation — draft for owner review. The Owner/Admin/Member product permission baseline remains unchanged. This document defines Appwrite Auth, TablesDB permissions and server-side authorization.

## 1. Scope and evaluation principles

Authorization is company-scoped. Permission in one company grants no permission in another.

Every protected request must combine:
- verified Appwrite Auth identity;
- validated request-scoped X-Company-Id;
- active membership for that Appwrite user and company;
- role read from the authoritative membership record;
- permission for the requested action.

The company header never grants access. Client-supplied user IDs or role values are never authoritative. Deny by default if identity, company context, membership or permission is absent or ambiguous.

## 2. Approved Phase 1 permission matrix

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View core company profile | Allow | Allow | Allow |
| Edit company name, description and industry | Allow | Allow | Deny |
| Create Member invitation | Allow | Allow | Deny |
| Create Admin invitation | Allow | Deny | Deny |
| Revoke Member invitation | Allow | Allow | Deny |
| Revoke Admin invitation | Allow | Deny | Deny |
| Change roles, remove members or manage Owners | Owner authority only through explicitly protected operations | Deny | Deny |
| Departments, teams, organisational roles/responsibilities, policies, workflows and documents | Out of Phase 1 | Out of Phase 1 | Out of Phase 1 |

Owner may invite Admin or Member. Admin may invite Member only. Neither may grant Owner through an invitation. Member cannot invite or revoke invitations.

## 3. Authentication and permission evaluation

For each protected operation:
1. Verify the Appwrite Auth session server-side.
2. Derive the Appwrite user ID from the verified session.
3. Validate X-Company-Id as request context.
4. Load active membership for that user/company.
5. Derive role from the membership record.
6. Check the role/action matrix.
7. Perform the operation through a user-scoped permission-preserving path where possible.
8. For narrowly privileged server operations, repeat identity, membership and role authorization before using the server API key.
9. Deny if any required fact is absent or ambiguous.

Appwrite API-key-authenticated server requests can bypass resource permissions. They do not bypass the application's duty to authorize the caller. API keys remain server-only.

## 4. TablesDB permission enforcement

Appwrite TablesDB permissions are its own policy mechanism and are not interchangeable with SQL row-level security.

Requirements:
- Enable Row Security on every company-owned table.
- Use default-deny access.
- Avoid broad table-level permissions.
- Grant row access only to authorized company members and required operations.
- Restrict invitation token hashes, invitation slots and company security-state rows from ordinary clients.
- Independently enforce role checks in server operations.
- Reconcile permissions after membership/role changes and member removal.

Table-level and row-level permissions are additive. The complete set of grants must be reviewed together. Exact permission syntax, group/team mapping and reconciliation behaviour remain OPEN — NOT VERIFIED.

## 5. Owner rules

Fixed requirements:
- Multiple Owners are allowed.
- Company creation and initial Owner assignment are atomic.
- An active company must retain at least one active Owner.
- Owner role is never assigned by invitation.
- Owner removal, demotion and transfer must be transactionally protected.
- Application-only Owner-count checks are insufficient.

Appwrite TablesDB transactions are optimistic and use commit-time conflict detection for changed rows; do not describe them as SELECT FOR UPDATE locks.

Proposed approach: every ownership-changing transaction updates a shared company_security_state guard row in the same transaction as membership changes. A conflict requires re-reading current state, rechecking caller authority and Owner count, and only then considering a bounded retry. The guarantee remains OPEN — NOT VERIFIED until tested against a real Appwrite project.

## 6. Invitation lifecycle permissions

### Creation
- Owner: Admin or Member.
- Admin: Member only.
- Member: denied.
- Active member cannot be invited.
- One active pending invitation per company/normalized email.
- Seven-day expiry.
- Normalized email is trim plus lowercase.
- No Owner invitation.

### Acceptance
- Authenticated Appwrite user with verified email only.
- Verified email must match invitation email.
- Role is taken from stored invitation, not client input.
- Membership creation and invitation acceptance occur atomically.
- Duplicate membership is prevented.
- Pending, expired, revoked or previously accepted token is rejected as appropriate.

### Revocation
- Owner may revoke pending Admin or Member invitations.
- Admin may revoke pending Member invitations only.
- Member cannot revoke.
- Accepted invitation cannot be revoked to remove an existing member; membership removal is a separate Owner-protected operation.

### Manual delivery
Use the approved $0 manual flow. Generate a 256-bit random token, store only SHA-256 hash, show the copyable link once, and require the inviter to verify the recipient address. Put the token in URL fragment, not query string. Reject missing/empty/malformed tokens, clear the fragment from browser history after capture, keep token in memory only, and never log raw URL/token. Do not pass token through authentication redirects; recipient reopens original link after sign-in.

## 7. Membership and permission lifecycle

Membership status is authoritative for company access. A pending invitation is not membership.

On membership creation, role change, deactivation or removal:
- update membership state;
- reconcile affected Appwrite row permissions;
- ensure removed/downgraded users lose prior access;
- preserve company-scoped access for remaining authorized members;
- keep sensitive invitation/security records restricted.

The exact permission-reconciliation mechanism and failure recovery must be tested. Do not assume a membership-row update automatically revokes permissions on other rows.

## 8. Minimum authorization test matrix

| Scenario | Required result |
|---|---|
| No valid Appwrite session | Deny |
| Valid user, no membership in selected company | Deny |
| Client changes X-Company-Id to another tenant | Deny |
| Client supplies a different user ID or role | Ignore/reject; use verified identity and stored role |
| Owner views/edits profile and invites Admin/Member | Permit |
| Admin views/edits profile and invites Member | Permit |
| Admin attempts Admin invitation | Deny |
| Admin attempts role changes, member removal or Owner management | Deny |
| Member views profile | Permit |
| Member attempts profile edit or invitation management | Deny |
| Pending invitation attempts company-data access | Deny |
| Two or more Owners exist | Supported |
| Attempt to remove/demote last Owner | Deny transactionally |
| Concurrent ownership changes could remove all Owners | Conflict/revalidation preserves at least one Owner |
| Appwrite row permission does not authorize access | Deny |
| API-key operation is called for unauthorized user | Server-side authorization denies |

These are required outcomes, not evidence of test execution.

## 9. OPEN — NOT VERIFIED before implementation

- Exact Appwrite Auth verification and request-scoped SDK pattern.
- Exact table and row permission configuration for each operation.
- Additive permission interactions and default table settings.
- Membership/role permission reconciliation and revocation behaviour.
- TablesDB uniqueness and invitation-slot conflict handling.
- Shared security-state guard effectiveness under concurrent Owner changes.
- Transaction rollback, retry, idempotency and failure handling.
- Audit events, safe error responses and rate limits.

A real isolated Appwrite project must be used for platform-specific permission and concurrency tests before build authorization. No such project has been created and no tests have been run.
## 10. Role-to-enforcement mapping and permission-change controls

This table describes the intended logical mapping. It deliberately does not prescribe unverified Appwrite permission strings, team membership semantics or grant limits.

| Role | Server-side authorization | Intended TablesDB access boundary |
|---|---|---|
| Owner | Verified identity + active company membership + stored Owner role + explicit operation check | Company profile read/write; invitation operations within Owner limits; protected ownership operations only through trusted server mediation |
| Admin | Verified identity + active company membership + stored Admin role + explicit operation check | Company profile read/write; Member invitation operations only |
| Member | Verified identity + active company membership + stored Member role + explicit operation check | Company profile read only |
| No membership / inactive membership | Deny | No company-row access |
| Pending invitee | Not membership; acceptance endpoint only after verified-email and token checks | No company-data access |
| Removed/downgraded member | Re-evaluate current membership and role on every request | All obsolete row grants must be revoked/reconciled |

For all roles:
- The server obtains identity from the verified Appwrite session, never client input.
- X-Company-Id is validated against that identity's active membership on every protected request.
- Server-side role checks are mandatory even when a row permission grants access.
- User-scoped requests must still satisfy TablesDB permissions.
- Privileged API-key requests require independent server-side authorization because API-key access can bypass resource permissions.
- Sensitive invitation and security-state rows are not directly exposed to ordinary clients.

Permission reconciliation must account for every affected company row and any table-level grant. A membership-row change alone is not proof that other row permissions have changed. If reconciliation fails partway, fail closed for the affected operation, record a safe audit event, and complete a defined repair/reconciliation step before restoring access. Exact Appwrite implementation remains OPEN — NOT VERIFIED.

## 11. Expanded concurrency acceptance cases

Before release, the test plan must include:
- simultaneous creation of two invitations for the same company/normalized email;
- reissue racing acceptance and reissue racing revocation;
- two concurrent acceptances of one invitation;
- acceptance at the expiry boundary;
- injected failure during invitation acceptance to verify atomic rollback of both invitation and membership;
- duplicate membership creation attempts;
- company creation failure before initial Owner membership commits;
- concurrent last-Owner removal/demotion;
- concurrent ownership transfers;
- conflict followed by re-read, full re-authorization and bounded retry;
- permission reconciliation after Owner-to-Admin and Admin-to-Member changes and after membership removal;
- direct SDK attempts before and after permission reconciliation.

Each test must record expected and observed outcomes without exposing tokens, credentials or other secrets. A test not run is NOT RUN, never PASS.

## 12. Separate test-project authorization

An isolated Appwrite test project is required for platform-specific verification, but creating or using an Appwrite account/project requires separate explicit owner authorization. This documentation amendment does not grant that authorization. Until it is separately granted, all platform guarantees remain OPEN — NOT VERIFIED.
