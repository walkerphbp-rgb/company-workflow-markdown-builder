# Role-Based Access Control (RBAC)

**Status:** Project-owner-approved Phase 1 permission baseline. The matrix below is approved for design and implementation planning; it does not authorise implementation. Exact Owner lifecycle operations and invitation lifecycle mechanics remain subject to the safeguards and open design items below.

## 1. Scope and evaluation principles

Authorisation is company-scoped. A user's permission in one company does not grant permission in another company. Every protected request must combine:
- verified Supabase Auth identity;
- validated request-scoped `X-Company-Id` context;
- active membership in that company;
- permission for the requested action.

The company header alone never grants access. Deny by default if identity, company context, membership or permission is absent or ambiguous.

## 2. Approved Phase 1 permission matrix

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View core company profile | Allow | Allow | Allow |
| Edit company name, description and industry | Allow | Allow | Deny |
| Create invitations | Allow | Allow | Deny |
| Revoke invitations | Allow | Allow | Deny |
| Change roles, remove members, or manage Owners | Owner authority, subject to the protected ownership rules and explicitly implemented operations | Deny | Deny |
| Departments, teams, organisational roles/responsibilities, policies, workflows and documents | Out of Phase 1 | Out of Phase 1 | Out of Phase 1 |

This matrix is the approved Phase 1 baseline. It does not grant Admin authority to change roles, remove members, or manage Owners. Members have read-only access to the core company profile.

## 3. Approved Owner rules

The following are fixed requirements:
- A company may have multiple Owners.
- Company creation and initial Owner assignment are atomic.
- An active company must retain at least one Owner.
- Removing or demoting an Owner must be protected transactionally using `SELECT ... FOR UPDATE`.
- An application-only check of the number of Owners is insufficient.
- Owner membership and authority are scoped to a specific company.

The Owner may exercise ownership and membership authority, but each supported operation must be explicitly defined in the implementation design and constrained by the transactional last-Owner invariant. No operation may leave an active company without an Owner.

## 4. Invitation-based membership

Phase 1 onboarding is invitation-based:
- Only Owners and Admins may create or revoke invitations.
- Members may not create or revoke invitations.
- A pending invitation grants no company data access.
- Acceptance must be bound to the authenticated identity.
- The client cannot select or elevate the role assigned by the invitation.
- The accepted role must be one of the approved Phase 1 roles and assigned through a trusted server/database path.

The following mechanics remain to be specified before implementation: invitation expiry; email matching and identity binding; whether invitations can be resent; duplicate invitations; revocation after acceptance; acceptance/revocation races; and audit records. These are lifecycle details, not permission to change the approved role matrix.

## 5. Permission evaluation

For each protected action:
1. Verify the Supabase JWT server-side.
2. Derive the user identity from the verified token and database `auth.uid()`.
3. Validate the requested company context.
4. Check active membership for that identity and company.
5. Check the approved permission for the requested action.
6. Execute through a database path protected by RLS.
7. Deny by default if any required fact is absent or ambiguous.

Application permission checks supplement RLS. They do not replace database enforcement.

## 6. Owner lifecycle requirements

### Initial assignment

The company and its initial Owner membership must be created in one atomic transaction. The creator must not become Owner through a separate follow-up request that can fail independently.

### Multiple Owners

The data model and policies must permit more than one Owner for a company. No uniqueness rule may accidentally restrict a company to exactly one Owner.

### Last-Owner protection

A transaction changing an Owner membership must lock the relevant state using `SELECT ... FOR UPDATE`, evaluate the resulting Owner count while the lock is held, and reject a change that would leave an active company with no Owner. The concrete lock target, lock order and transaction implementation must be designed and reviewed before migration or code work.

## 7. Minimum authorisation test matrix

| Scenario | Required result |
|---|---|
| No valid JWT | Deny |
| Valid user, no membership in selected company | Deny |
| Client changes `X-Company-Id` to another tenant | Deny |
| User ID supplied in request differs from verified identity | Ignore supplied identity; use verified identity |
| Owner views/edits profile and manages invitations | Permit |
| Admin views/edits profile and manages invitations | Permit |
| Admin attempts role changes, member removal or Owner management | Deny |
| Member views profile | Permit |
| Member attempts profile edit or invitation management | Deny |
| Two or more Owners exist | Supported |
| Attempt to remove/demote last Owner | Deny transactionally |
| Concurrent changes would remove all Owners | At least one transaction must fail; invariant preserved |
| RLS policy does not authorise row/action | Deny, even if application check is bypassed |
| Pending invitation attempts to access company data | Deny |

These are required test outcomes; no test execution is claimed by this document.

## 8. Decisions and design details still required before implementation

Specify and review:
- exact Owner operations for changing roles, removing members, and transferring/removing ownership;
- invitation expiry, email matching, duplicate/re-invitation, acceptance and revocation lifecycle;
- exact schema constraints and role representation;
- exact RLS expressions and grants;
- trusted server/database paths for invitation acceptance and membership changes;
- transaction, locking and concurrency implementation for Owner changes;
- audit events and safe error handling.

Workflow approvals and document permissions are deferred with those features; they are not implied by company RBAC.
