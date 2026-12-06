# Phase 1 Scope and Acceptance Criteria

**Status:** Acceptance baseline for project-owner review. The approved technology and security invariants are fixed. The precise Phase 1 feature scope and acceptance decision must be confirmed before implementation. This document does not authorise implementation, Supabase setup, credentials, deployment, or paid services.

## 1. Product intent

The wider product concept is to let users create company profiles and organisational context, define workflows, and generate Markdown documentation. The proposed broader capabilities include departments/teams, roles/responsibilities, policies, workflow steps and approvals, exception/escalation handling, Markdown create/edit/preview/export, document library/version history, and optional GitHub integration.

## 2. Phase 1 exclusions

The following are deferred and must not be implemented in Phase 1:
- workflow builder and workflow execution;
- workflow approvals, exceptions, and escalations;
- Markdown generation, editing, preview, and export;
- document library and version history;
- GitHub integration for company/workflow/document content.

No schema tables, UI, APIs, or integrations for these deferred capabilities should be added speculatively.

## 3. Phase 1 scope requiring owner confirmation

The currently available approval record does not fully specify which company-profile features must ship in Phase 1. The following are candidate profile capabilities from the approved product concept, but their exact inclusion and fields need an explicit acceptance decision:
- create and maintain a company profile;
- departments or teams;
- organisational roles and responsibilities;
- company policies.

Do not treat candidate features as fully accepted implementation scope until the owner confirms the Phase 1 feature list and required fields.

## 4. Fixed architecture and security acceptance gates

These gates are mandatory regardless of the final profile feature list.

### A. Stack and boundaries

- Next.js and TypeScript are used for the web application.
- Supabase Auth is the authentication system.
- PostgreSQL is the database and RLS is the authoritative tenant-isolation control.
- GitHub Actions is the approved CI platform; a workflow must only be added after required checks and execution context are specified.
- No unapproved paid service, deployment platform, or extra infrastructure is introduced.

### B. Authentication and company context

- Protected requests require a verified Supabase Auth Bearer JWT.
- The server derives identity from the verified JWT.
- `X-Company-Id` is request-scoped tenant selection only.
- The selected company is validated against the verified user's membership and required permission.
- Missing/invalid authentication, company context, membership, or permission fails closed.

### C. Database tenant isolation

- Every company-owned table has a clear tenant relationship.
- RLS is enabled and policies constrain access using the verified identity mapped through `auth.uid()`.
- Cross-tenant reads, inserts, updates, and deletes are denied by database policies.
- Updates cannot move records from one tenant to another.
- Application checks do not substitute for RLS.

### D. Company and Owner integrity

- Company creation and initial Owner assignment are atomic.
- Multiple Owners are supported.
- An active company cannot be left without an Owner.
- Owner removal/demotion uses transactional `SELECT ... FOR UPDATE` protection.
- Concurrent ownership-change tests demonstrate that the invariant holds.

### E. Secure engineering

- No secrets or privileged credentials are committed or exposed to client code.
- Inputs are validated and database access is parameterised.
- Security-sensitive data is not written to logs unnecessarily.
- Automated tests cover authentication failures, membership failures, cross-tenant access, onboarding rollback, and Owner concurrency.

## 5. Required verification evidence

Before a Phase 1 release can be accepted, provide evidence for:
- successful valid-user authentication and denied invalid-token cases;
- company-context and membership authorisation;
- RLS enforcement for every company-owned table and CRUD operation in scope;
- negative cross-tenant tests;
- atomic company/initial-Owner creation and rollback;
- multiple Owner behaviour and concurrent last-Owner protection;
- all agreed unit and integration tests;
- GitHub Actions run results for the approved checks;
- dependency/security review appropriate to the implemented dependencies.

A test not run is **NOT RUN**, not PASS. A planned policy or test is not evidence that it exists or works.

## 6. Documentation and implementation gates

Before implementation begins:
1. Project owner approves the final Phase 1 feature list and profile fields.
2. Project owner approves the RBAC role/permission matrix beyond the fixed Owner invariants.
3. Data model, constraints, and deletion/lifecycle behaviour are specified.
4. JWT verification and server/database access design is specified.
5. Exact RLS policies and transactional Owner operations are reviewed.
6. Acceptance tests and CI checks are defined.
7. Team A independently reviews the design and records findings.

Implementation authorisation is a separate decision after these gates. This documentation task itself does not grant that authorisation.

## 7. Explicitly out of scope for this milestone

- Application source code or UI;
- database schema or migrations;
- Supabase project creation/configuration;
- credentials, secrets, or live database access;
- CI workflow implementation or deployment;
- paid services, upgrades, or new infrastructure;
- workflows, Markdown generation, version history, and GitHub integration.

## 8. Project-owner decisions still needed

The acceptance record is incomplete until the owner confirms:
- exact Phase 1 profile features and required fields;
- whether departments/teams, organisational roles/responsibilities, and policies are in Phase 1;
- approved non-Owner roles and permissions;
- membership invitation/removal/suspension lifecycle;
- company archival/deletion and data-retention behaviour;
- audit requirements and acceptance evidence expectations.

Until these are resolved, this document is a complete record of fixed gates, exclusions, and open acceptance decisions—not a claim that all Phase 1 product requirements have already been approved.
