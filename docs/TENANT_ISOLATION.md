# Tenant Isolation and Authentication Security

**Status:** Project-owner-approved Phase 1 scope and RBAC baseline. This document defines security requirements, not executable policy SQL, migration instructions, or implementation authorisation.

## 1. Approved Phase 1 boundary

Phase 1 covers:
- core company profile: required name, optional description and optional industry;
- authenticated company membership;
- Owner, Admin and Member company-scoped roles;
- invitation-based membership onboarding;
- tenant isolation and Owner integrity safeguards.

Departments, teams, organisational roles/responsibilities, policies, workflows, Markdown generation, document history and GitHub integration are deferred.

The approved permission matrix is recorded in `RBAC.md`: Owner and Admin may view/edit the core profile and create/revoke invitations; Member may view the profile only. Admin and Member cannot change roles, remove members or manage Owners. Owner operations remain subject to explicit transactional safeguards.

## 2. Security objective

A user authenticated for one company must not read, create, update or delete another company's data unless an explicitly approved cross-company capability is later designed. No such cross-company capability is currently approved.

PostgreSQL RLS is the authoritative data-access boundary. Server-side checks are required but are not sufficient by themselves.

## 3. Request contract

Protected requests use:
- `Authorization: Bearer <Supabase access token>`;
- `X-Company-Id: <requested company identifier>`.

Both values are untrusted until validated.

### Authentication sequence

1. Receive the request.
2. Extract the Bearer token without logging or exposing it.
3. Verify the token server-side using a selected Supabase-supported verification mechanism.
4. Reject missing, malformed, expired, invalid or unverifiable tokens.
5. Derive authenticated identity from the verified token; do not accept a user ID from request JSON, query parameters or headers as identity.
6. Validate the requested company context.
7. Establish that the verified user has active membership in that company and the approved permission for the requested action. A pending invitation is not active membership.
8. Perform the operation through a database access path that remains subject to intended RLS policies.
9. Return only data authorised for that identity and company.

The exact verifier, key/JWKS handling, token audience/issuer checks, session refresh behaviour and server client construction must be specified before implementation.

## 4. Meaning of X-Company-Id

`X-Company-Id` selects the company context for one request. It is not:
- proof that the caller owns or belongs to the company;
- a substitute for JWT authentication;
- a role or permission claim;
- permission to switch tenants without membership validation.

Reject malformed or missing company context on endpoints that require a company. Do not silently fall back to a default company or reuse another request's company context. Context must be request-scoped and must not leak across concurrent requests.

## 5. Database identity and RLS

The verified Supabase identity must be mapped through PostgreSQL `auth.uid()` for RLS decisions.

For every company-owned table:
- enable RLS;
- define explicit policies for required operations;
- scope rows to the user's verified active membership in the row's company;
- apply the approved role/permission checks;
- deny access by default when no policy authorises the operation.

Policies must not trust a caller-controlled `company_id` alone. Insert policies must ensure that the new row's company is one the authenticated user is authorised to act within. Update policies must constrain both the existing row and resulting row so a caller cannot move a record between tenants.

The policies must implement the approved RBAC matrix: Owner/Admin profile read and edit; Member profile read only; Owner/Admin invitation create and revoke; no Admin or Member role/Owner management. Exact SQL expressions, policy names, grants, database roles and helper functions remain to be designed and reviewed before migration authorisation.

## 6. Server and privileged access

- Keep Supabase service-role keys and other privileged credentials server-side only.
- Never expose privileged credentials through browser bundles, public environment variables, source control, logs or Markdown exports.
- Prefer a user-scoped database access path that preserves RLS.
- If a privileged server-side operation is unavoidable, document its narrow purpose, validate verified identity and company membership before invocation, constrain the operation to the intended company, and obtain project-owner review.
- Do not disable RLS or use broad bypasses as a convenience workaround.

## 7. Invitation-based membership

Only Owners and Admins may create or revoke invitations; Members may not. A pending invitation is a company-scoped offer, not an active membership, and grants no company data access. Acceptance must be bound to the authenticated identity and must not permit client-selected role elevation. The accepted role must be constrained to the approved role assignment.

Invitation expiry, email matching, duplicate/re-invitation, acceptance/revocation races and audit semantics remain design items to resolve before implementation.

## 8. Company onboarding transaction

Company creation and initial Owner assignment must be a single atomic transaction:
- create the company;
- create the initial membership with Owner role;
- commit both together, or roll back both.

The exact RPC/function or transaction mechanism remains open. The implementation must ensure that a company cannot be observed in a committed state without its initial Owner.

## 9. Owner invariant and concurrency

Multiple Owners are permitted. An active company must always have at least one Owner.

A removal or demotion operation must:
1. execute within a database transaction;
2. lock the relevant company/membership state using the approved `SELECT ... FOR UPDATE` approach;
3. evaluate the Owner count while holding the relevant lock;
4. reject a change that would leave zero Owners;
5. commit the membership change only if the invariant remains true.

The exact lock target, lock order, isolation level, retry behaviour and handling of simultaneous ownership changes require a concrete reviewed design. Application-only count checks are not acceptable.

## 10. Required security test cases

Before release, automated tests must demonstrate:
- unauthenticated request is denied;
- missing, malformed, expired or invalid JWT is denied;
- verified user identity cannot be overridden by a client-supplied user ID;
- missing or malformed company context is denied where required;
- a user cannot access a company of which they are not an active member;
- a Member cannot edit the company profile or manage invitations;
- an Admin cannot change roles, remove members or manage Owners;
- a user cannot access another tenant's rows by changing `X-Company-Id`;
- cross-tenant reads and writes are denied at the RLS boundary;
- inserts cannot assign rows to an unauthorised company;
- updates cannot move rows across tenants;
- pending invitations grant no access and acceptance cannot elevate roles;
- multiple Owners can coexist;
- the last Owner cannot be removed or demoted;
- concurrent ownership changes cannot leave an active company with zero Owners;
- failed onboarding rolls back both company and initial membership;
- no privileged credential is present in client assets, repository files, logs or generated documents.

Tests must use isolated test data and must not require production credentials or production data. These are required tests, not evidence that tests have already run.

## 11. Open security design items

Before implementation, resolve and review:
- exact JWT verification library/API and trust configuration;
- request middleware/server-component/API route boundaries;
- database connection and Supabase client strategy;
- exact RLS policies and grants for every table/operation;
- transaction/RPC design for onboarding, invitation acceptance and Owner changes;
- invitation creation, acceptance, expiry, revocation and re-invitation rules;
- lock target/order and concurrency strategy for Owner protection;
- audit logging, rate limiting, data retention and security error responses;
- test harness and safe local/test database strategy.

This document does not configure Supabase, create secrets, run migrations or authorise deployment.
