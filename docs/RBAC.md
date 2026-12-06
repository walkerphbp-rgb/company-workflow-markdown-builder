# Role-Based Access Control (RBAC)

**Status:** Revised Phase 1 role baseline. Owner invariants are approved. Owner, Admin, and Member are the proposed fixed application roles for Phase 1; the Admin and Member permission matrix remains a required owner decision before implementation.

## 1. Scope

Authorisation is company-scoped. A user's permission in one company does not grant permission in another company. Every protected request must combine:
- verified Supabase Auth identity;
- validated `X-Company-Id` request context;
- active membership in that company;
- permission for the requested action.

The company header alone never grants access.

## 2. Approved Owner rules

The following are fixed requirements:
- A company may have multiple Owners.
- Company creation and initial Owner assignment are atomic.
- An active company must retain at least one Owner.
- Removing or demoting an Owner must be protected transactionally using `SELECT ... FOR UPDATE`.
- An application-only check of the number of Owners is insufficient.
- Owner membership is scoped to a specific company.

The precise Owner action list (for example, which profile settings or membership administration actions Owners may perform) still requires explicit approval. Do not infer additional privileges merely from the title.

## 3. Phase 1 application roles

Phase 1 uses the proposed fixed application roles Owner, Admin, and Member. These are company-scoped security roles, distinct from future organisational job titles, roles, and responsibilities.

The Owner rules in section 2 are approved. Admin and Member are proposed role names only; no privilege may be inferred from either label. The following is a permission proposal for project-owner review, not an approved grant:

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View core company profile | Proposed: allow | Proposed: allow | Proposed: allow |
| Edit company name, description, and industry | Proposed: allow | Proposed: allow | Proposed: deny |
| Create and revoke invitations | Proposed: allow | Proposed: allow | Proposed: deny |
| Change roles, remove members, or manage Owners | Owner authority; exact operations require approval | Proposed: deny | Proposed: deny |
| Departments, teams, organisational roles, policies, workflows, or documents | Out of Phase 1 | Out of Phase 1 | Out of Phase 1 |

The project owner must approve or amend every proposed Admin and Member permission before implementation. Roles are fixed for Phase 1; custom roles are deferred.

Membership onboarding is invitation-based. Only an authorised inviter may create or revoke invitations. An invitation is pending and grants no company access; acceptance must be bound to the authenticated identity and must not allow client-selected role elevation. The proposal is that Owners and Admins may invite, while Members may not. Invitation expiry, email matching, revocation, and re-invitation rules require owner approval.

Before implementation, the project owner must approve:
- the Admin and Member permission matrix;
- who may invite, revoke invitations, change roles, suspend, or remove members;
- exact Owner-only membership and ownership operations;
- invitation expiry, acceptance, revocation, and re-invitation behaviour;
- whether any action requires more than one approver.

## 4. Permission evaluation

For each protected action:
1. Verify the Supabase JWT server-side.
2. Derive the user identity from the verified token and database `auth.uid()`.
3. Validate the requested company context.
4. Load/check membership for that identity and company.
5. Check the approved permission for the requested action.
6. Execute through a database path protected by RLS.
7. Deny by default if identity, membership, company context, or permission is absent or ambiguous.

Application permission checks supplement RLS. They do not replace database enforcement.

## 5. Owner lifecycle requirements

### Initial assignment

The company and its initial Owner membership must be created in one atomic transaction. The creator must not become Owner through a separate follow-up request that can fail independently.

### Multiple Owners

The data model and policies must permit more than one Owner for a company. No uniqueness rule may accidentally restrict a company to exactly one Owner.

### Last-Owner protection

A transaction changing an Owner membership must lock the relevant state using `SELECT ... FOR UPDATE`, evaluate the resulting Owner count while the lock is held, and reject a change that would leave an active company with no Owner. The concrete locking and transaction implementation remains to be designed and reviewed.

## 6. Minimum authorisation test matrix

| Scenario | Required result |
|---|---|
| No valid JWT | Deny |
| Valid user, no membership in selected company | Deny |
| Client changes `X-Company-Id` to another tenant | Deny |
| User ID supplied in request differs from verified identity | Ignore supplied identity; use verified identity |
| Active Owner membership | Permit only explicitly approved Owner actions |
| Two or more Owners exist | Supported |
| Attempt to remove/demote last Owner | Deny transactionally |
| Concurrent changes would remove all Owners | At least one transaction must fail; invariant preserved |
| RLS policy does not authorise row/action | Deny, even if application check is bypassed |

Non-Owner test rows must be completed from the final approved permission matrix before implementation.

## 7. Decisions required before implementation

The project owner must approve the proposed role/permission matrix and invitation-based membership lifecycle. That matrix must identify, at minimum, who can:
- view and edit company profile information;
- manage departments/teams, organisational roles, responsibilities, and policies (if in Phase 1);
- create, send, revoke, and manage invitations; accept invitations; and manage active members;
- assign, change, or remove Owners;
- access any future workflow or document capabilities.

Workflow approvals and document permissions are deferred with those features; they are not implied by company RBAC.

Do not implement a guessed permission matrix. Until approval, only the Owner invariants above are settled design requirements.
