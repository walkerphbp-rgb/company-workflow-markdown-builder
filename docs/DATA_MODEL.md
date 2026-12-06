# Phase 1 Logical Data Model

**Status:** Project-owner-approved Phase 1 scope and role baseline. This is a logical design, not an executable schema or migration authorisation.

## 1. Approved modelling principles

1. A company is the tenant boundary.
2. Every company-owned row carries a non-null `company_id` (or an equivalent enforceable relationship that cannot cross tenants).
3. A Supabase Auth user is identified by the verified identity exposed to PostgreSQL as `auth.uid()`.
4. Company membership is explicit; possession of a company ID is not membership.
5. Owner membership is explicit and supports multiple Owners.
6. PostgreSQL RLS is the authoritative tenant-data access boundary.
7. The request's `X-Company-Id` selects request-scoped company context; it does not prove membership or grant access.

## 2. Approved Phase 1 product scope

Phase 1 includes:
- create, view, and edit a core company profile;
- required company name;
- optional company description;
- optional industry;
- authenticated company membership and company-scoped access roles;
- invitation-based membership onboarding;
- tenant isolation and the Owner integrity safeguards in this design set.

The following are explicitly deferred: departments and teams; organisational roles and responsibilities; company policies; workflow definitions and execution; approvals, exceptions and escalations; Markdown generation/editing/preview/export; document libraries and version history; GitHub integration.

Do not add speculative tables or UI/API surfaces for deferred capabilities during Phase 1.

## 3. Core logical entities

### Company

Represents one tenant and the root of its company-owned data.

Approved logical attributes:
- stable primary identifier;
- required company name;
- optional company description;
- optional industry;
- creation and update timestamps.

Company archival/suspension and deletion lifecycle are not part of the approved Phase 1 feature scope. The approved design-only boundary is recorded in `BACKUP_AND_DATA_RETENTION.md`: Phase 1 has no company-deletion feature, no in-app account-deletion feature, and no automatic cascade deletion. Detailed retention periods and future deletion workflows remain open before schema implementation.

A company must not be committed unless its initial Owner membership is committed in the same transaction.

### User identity

Represents a Supabase Auth identity. Authentication is managed by Supabase Auth; the application must not create a parallel password store or trust a user ID submitted by the client.

The database relationship must map the verified identity to the Auth user identifier used by `auth.uid()`. Whether a separate application profile table is needed remains unresolved; do not assume one.

### Company membership

Associates an Auth user with a company and records their company-scoped role.

Required conceptual properties:
- company reference;
- Auth user reference;
- role designation;
- active/pending lifecycle state as appropriate to the invitation model;
- timestamps needed for traceability.

A uniqueness rule must prevent duplicate active membership for the same user/company combination. Exact treatment of historical memberships and rejoining remains a schema decision.

The fixed Phase 1 roles are Owner, Admin, and Member. Their approved permissions are recorded in `RBAC.md`. Multiple Owners are permitted; an active company must retain at least one Owner.

### Invitation

Represents a pending, company-scoped offer to join a company. A pending invitation is not an active membership and grants no access to company data.

The invitation must not permit client-selected role elevation. Acceptance must be bound to the authenticated identity and result in membership with only an approved role. Exact fields, expiry, email matching, acceptance, revocation, duplicate handling and re-invitation rules must be specified before implementation.

## 4. Approved Phase 1 access roles

- **Owner:** view and edit the core company profile; create and revoke invitations; exercise ownership and membership authority only through explicitly designed and protected operations.
- **Admin:** view and edit the core company profile; create and revoke invitations; cannot change roles, remove members, or manage Owners.
- **Member:** view the core company profile; cannot edit it or manage invitations.

The detailed permission matrix and Owner-operation caveats are in `RBAC.md`. Do not infer privileges beyond that matrix.

## 5. Relationships and integrity rules

The eventual schema must represent:
- one company to many memberships;
- one Auth user to zero or many company memberships;
- each membership to exactly one company and one Auth identity;
- a company to one or more Owner memberships while active;
- invitations belonging to exactly one company.

Required integrity behaviour:
- company and initial Owner creation are atomic;
- company-owned child rows cannot reference a different tenant's parent;
- membership uniqueness is enforced in the database;
- last-Owner removal/demotion is blocked transactionally;
- concurrent membership changes cannot violate the one-or-more-Owners invariant;
- pending invitations grant no access;
- accepting an invitation cannot elevate the role beyond the approved invitation role;
- deletion behaviour must not accidentally orphan or expose tenant-owned records.

Composite foreign keys or equivalent constraints may be appropriate to enforce same-company parent/child relationships, but exact implementation remains open.

## 6. Tenant key and identifier handling

The request's `X-Company-Id` is a selector, not an authority. It must be validated against the authenticated user's active membership. Do not rely on UUID unpredictability as an authorisation control.

The precise identifier type and public representation remain unresolved. Avoid leaking internal identifiers in generated content or logs unless required and approved.

## 7. Schema decisions required before migrations

Specify and review:
- exact SQL types, nullability, defaults, constraints, indexes and field-length limits for company name, description and industry;
- exact membership and invitation table shapes and lifecycle transitions;
- uniqueness, indexes, foreign keys and composite tenant constraints;
- company/user deletion and data-retention behaviour;
- audit metadata requirements;
- RLS policy expressions and database grants;
- transaction/RPC strategy for company creation, invitation acceptance and Owner protection;
- lock target/order and concurrency behaviour for Owner changes.

No schema, migration or live database change is included in this documentation milestone.
