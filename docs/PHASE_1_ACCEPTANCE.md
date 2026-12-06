# Phase 1 Scope and Acceptance Criteria

**Status:** Project-owner-approved Phase 1 scope and RBAC baseline. The technology and core security invariants are approved. This document records the accepted product boundary and the remaining technical design/release gates. It does not authorise implementation, Supabase setup, credentials, deployment or paid services.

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
- role-based permissions specified in section 4;
- tenant isolation enforced by PostgreSQL RLS;
- atomic company creation and initial Owner assignment;
- transactional protection of the last-Owner invariant.

No other company-context features are included in Phase 1.

## 3. Explicit Phase 1 exclusions

The following are deferred and must not be implemented in Phase 1:
- departments or teams;
- organisational roles and responsibilities;
- company policies;
- workflow definitions, workflow steps and workflow execution;
- workflow approvals, exceptions and escalations;
- Markdown generation, editing, preview and export;
- document library and version history;
- GitHub integration for company, workflow or document content.

No schema tables, UI, APIs or integrations for these deferred capabilities should be added speculatively.

## 4. Approved role and permission matrix

All permissions are company-scoped.

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View core company profile | Allow | Allow | Allow |
| Edit company name, description and industry | Allow | Allow | Deny |
| Create invitations | Allow | Allow | Deny |
| Revoke invitations | Allow | Allow | Deny |
| Change roles, remove members or manage Owners | Owner authority, subject to explicit protected operations and last-Owner invariant | Deny | Deny |
| Deferred features listed in section 3 | Out of Phase 1 | Out of Phase 1 | Out of Phase 1 |

Owner, Admin and Member are application access roles, not organisational job titles. Admin cannot change roles, remove members or manage Owners. Member is read-only for the core profile and cannot manage invitations. The exact Owner operation flows must be specified in the technical design without weakening the approved invariant.

## 5. Fixed architecture and security acceptance gates

### A. Stack and boundaries

- Next.js and TypeScript are the approved application stack.
- Supabase Auth is the authentication system.
- PostgreSQL is the database and RLS is the authoritative tenant-isolation control.
- GitHub Actions is the approved CI platform; a workflow must only be added after required checks and execution context are specified.
- No unapproved paid service, deployment platform or extra infrastructure is introduced.

### B. Authentication and company context

- Protected requests require a verified Supabase Auth Bearer JWT.
- The server derives identity from the verified JWT.
- `X-Company-Id` is request-scoped tenant selection only.
- The selected company is validated against the verified user's active membership and approved permission.
- Pending invitations do not constitute active membership or grant data access.
- Missing/invalid authentication, company context, membership or permission fails closed.

### C. Database tenant isolation

- Every company-owned table has a clear tenant relationship.
- RLS is enabled and policies constrain access using the verified identity mapped through `auth.uid()`.
- Cross-tenant reads, inserts, updates and deletes are denied by database policies.
- Updates cannot move records from one tenant to another.
- Application checks do not substitute for RLS.
- The approved role matrix is enforced at the database boundary, not only in UI controls.

### D. Company and Owner integrity

- Company creation and initial Owner assignment are atomic.
- Multiple Owners are supported.
- An active company cannot be left without an Owner.
- Owner removal/demotion uses transactional `SELECT ... FOR UPDATE` protection.
- Concurrent ownership-change tests demonstrate that the invariant holds.

### E. Membership invitations

- Only Owners and Admins may create or revoke invitations.
- Pending invitations grant no company data access.
- Acceptance is bound to the authenticated identity and cannot elevate the role through client input.
- Invitation expiry, email matching, duplicate/re-invitation and race-handling rules are specified before implementation.

### F. Secure engineering

- No secrets or privileged credentials are committed or exposed to client code.
- Inputs are validated and database access is parameterised.
- Security-sensitive data is not written to logs unnecessarily.
- Automated tests cover authentication failures, membership failures, role permissions, cross-tenant access, invitation handling, onboarding rollback and Owner concurrency.

## 6. Required verification evidence before release

Before a Phase 1 release can be accepted, provide evidence for:
- successful valid-user authentication and denied invalid-token cases;
- company-context and membership authorisation;
- approved Owner/Admin/Member permission outcomes;
- RLS enforcement for every company-owned table and CRUD operation in scope;
- negative cross-tenant tests;
- invitation access denial, acceptance identity binding and role integrity;
- atomic company/initial-Owner creation and rollback;
- multiple-Owner behaviour and concurrent last-Owner protection;
- all agreed unit and integration tests;
- GitHub Actions run results for the approved checks;
- dependency/security review appropriate to the implemented dependencies.

A test not run is **NOT RUN**, not PASS. A planned policy or test is not evidence that it exists or works.

## 7. Remaining technical design gates before implementation

The product scope and role matrix are approved. The following technical details still require specification and review:
1. Exact SQL schema, types, nullability, constraints, indexes and same-tenant relationships.
2. Invitation data model and lifecycle: expiry, identity/email matching, duplicate handling, acceptance, revocation and race behaviour.
3. Exact Owner operations, transaction boundaries, lock target/order and concurrency handling.
4. JWT verification mechanism, issuer/audience validation and server-side Supabase client strategy.
5. Exact RLS policies, database grants, helper functions and privileged-operation boundaries.
6. Deletion, retention, backup and restore behaviour. The project owner has approved the design-only policy in `BACKUP_AND_DATA_RETENTION.md`; implementation feasibility and exact operational details remain subject to review.
7. Audit requirements, error handling, rate limiting and acceptance-test/CI definitions.

Team A must review the concrete technical design and record findings before implementation authorisation is requested.

### Gate 6 — approved design only

The project owner has approved the backup retention, restore objectives, and Phase 1 application data-deletion boundaries recorded in `BACKUP_AND_DATA_RETENTION.md`. This approval is for technical design documentation only. It does not authorise B2 bucket creation, lifecycle configuration, backup jobs or transfer, deletion-feature implementation, Supabase changes, or paid services. The existing B2 files must remain untouched. The dedicated backup bucket is a future design choice, subject to the $0 boundary and separate explicit authorisation. B2 lifecycle deletion remains disabled until backup integrity and restore tests pass; Object Lock is not approved.

The approved targets are 7 daily plus 4 weekly restore points, no default monthly archive, RPO up to 24 hours, RTO within 1 business day, and quarterly restore tests plus tests after material backup changes. These are design targets, not evidence of an operational backup system or guaranteed service levels. Supabase Free does not include automatic database backups, so a $0-compatible daily export and restore process must be demonstrated before implementation. Phase 1 has no company-deletion feature, no in-app account-deletion feature, and no automatic cascade deletion of company data.

## 8. Explicitly out of scope for this documentation milestone

- Application source code or UI;
- database schema migrations or live database changes;
- Supabase project creation/configuration;
- credentials, secrets or live database access;
- CI workflow implementation or deployment;
- paid services, upgrades or new infrastructure;
- departments, teams, organisational roles/responsibilities, policies, workflows, Markdown generation, version history and GitHub integration.

## 9. Authorisation boundary

Approval of this scope and permission matrix is design approval only. It is not authorisation to implement application code, create migrations, configure Supabase, provision credentials, enable CI workflows, deploy, or incur costs. Each such implementation milestone requires separate explicit authorisation.
