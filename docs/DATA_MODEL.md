# Phase 1 Logical Data Model

**Status:** Conceptual design only. This document does not define an executable schema or authorise migrations. The exact Phase 1 feature scope and detailed data fields require project-owner approval.

## 1. Modelling principles

1. A company is the tenant boundary.
2. Every company-owned row carries a non-null `company_id` (or an equivalent enforceable relationship that cannot cross tenants).
3. A Supabase Auth user is identified by the verified identity exposed to PostgreSQL as `auth.uid()`.
4. Company membership is explicit; possession of a company ID is not membership.
5. Owner membership is explicit and supports multiple Owners.
6. The database must enforce tenant isolation with RLS, not merely rely on application query filters.
7. This is a logical model, not a migration specification. Types, nullability, indexes, foreign keys, cascades, and exact constraints remain to be designed.

## 2. Core logical entities

### Company

Represents one tenant and the root of its company-owned data.

Candidate attributes requiring confirmation:
- stable primary identifier;
- display name;
- optional profile description and approved profile metadata;
- creation and update timestamps;
- lifecycle status, if company suspension or archival is in Phase 1.

A company must not be committed unless its initial Owner membership is committed in the same transaction.

### User identity

Represents a Supabase Auth identity. Authentication is managed by Supabase Auth; the application must not create a parallel password store or trust a user ID submitted by the client.

The database relationship must map the verified identity to the Auth user identifier used by `auth.uid()`. Whether a separate application profile table is needed is unresolved and must not be assumed.

### Company membership

Associates an Auth user with a company and records their company-scoped role.

Required conceptual properties:
- company reference;
- Auth user reference;
- role designation;
- membership lifecycle state, if invitations/suspension/removal are included;
- timestamps needed for traceability.

A uniqueness rule must prevent duplicate active membership for the same user/company combination. Exact treatment of historical memberships and rejoining is unresolved.

The Owner designation is approved. Multiple Owners are allowed, and each active company must retain at least one Owner. Other role names and permissions are not yet approved; see `RBAC.md`.

## 3. Company profile sub-entities

The broader product concept includes:
- departments or teams;
- roles and responsibilities;
- company policies.

These may become company-owned child entities, but their exact Phase 1 inclusion, relationships, attributes, ordering, and lifecycle are not yet confirmed. Do not create tables or fields based only on this conceptual list. If approved, each record must be tenant-scoped and protected by RLS.

## 4. Deferred domain entities

These are explicitly deferred from Phase 1 and are not part of the initial schema:
- workflow definitions, workflow steps, inputs and outputs;
- approval assignments and decisions;
- exception and escalation rules/events;
- generated Markdown documents and document revisions;
- document library/version-history records;
- GitHub repository links, publication records, or synchronisation state.

Do not create speculative tables for these capabilities during Phase 1.

## 5. Relationships and integrity rules

At minimum, the eventual schema must represent:
- one company to many memberships;
- one Auth user to zero or many company memberships;
- each membership to exactly one company and one Auth identity;
- a company to one or more Owner memberships while active.

Required integrity behaviour:
- company and initial Owner creation are atomic;
- company-owned child rows cannot reference a different tenant's parent;
- membership uniqueness is enforced in the database;
- last-Owner removal/demotion is blocked transactionally;
- concurrent membership changes cannot violate the one-or-more-Owners invariant;
- deletion behaviour must not accidentally orphan or expose tenant-owned records.

Composite foreign keys or equivalent constraints may be appropriate to enforce same-company parent/child relationships, but the exact implementation is an open schema decision.

## 6. Tenant key and identifier handling

The request's `X-Company-Id` is a selector, not an authority. It must be validated against the authenticated user's membership. Do not rely on UUID unpredictability as an authorisation control.

The precise identifier type and public representation are unresolved. Avoid leaking internal identifiers in generated content or logs unless required and approved.

## 7. Schema decisions still open

Before migrations are written, specify and review:
- exact company profile fields and required/optional status;
- whether departments, teams, role definitions, responsibilities, and policies are Phase 1 entities;
- membership status and invitation lifecycle;
- non-Owner roles and permission mapping;
- uniqueness, indexes, foreign keys, and composite tenant constraints;
- company deletion, user deletion, and data-retention behaviour;
- audit metadata requirements;
- RLS policy expressions and grants;
- transactional function/trigger strategy for company creation and Owner protection.

No schema, migration, or live database change is included in this documentation milestone.
