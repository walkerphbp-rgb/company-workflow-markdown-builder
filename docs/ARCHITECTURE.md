# Phase 1 Architecture

**Status:** Design baseline for project-owner review. This document describes the approved stack and security invariants; unresolved implementation choices are explicitly listed. It does not authorise application implementation, Supabase project setup, credentials, deployment, or paid services.

## 1. Product boundary

The intended product is a multi-tenant Company Profiles & Workflow-to-Markdown Builder. The broader product concept includes company profiles and organisational context (departments/teams, roles/responsibilities, policies), workflow definitions (steps, responsibilities, approvals, inputs/outputs, exceptions/escalations), Markdown authoring and export, a document library/version history, and optional GitHub integration.

**Phase 1 boundary:** workflows, Markdown generation, document versioning/library, and GitHub integration are deferred. Phase 1 must not implement these deferred capabilities. The Phase 1 company-profile feature set and acceptance detail are recorded in the project-owner-approved `PHASE_1_ACCEPTANCE.md`.

## 2. Approved technology baseline

| Concern | Approved choice |
|---|---|
| Web application | Next.js |
| Language | TypeScript |
| Authentication | Supabase Auth |
| Database | PostgreSQL |
| Database authorisation | PostgreSQL Row-Level Security (RLS) |
| CI platform | GitHub Actions |

No application hosting provider, deployment topology, paid service, additional framework, UI library, ORM, queue, runtime storage service, or external integration is approved by this baseline. The separately approved B2 backup concept is design-only and is not an application runtime storage approval.

## 3. Request and identity model

An authenticated request carries:
- a Supabase Auth Bearer access token;
- an `X-Company-Id` header identifying the company context requested for that operation.

The server must verify the JWT before trusting the caller's identity. The company header is untrusted request input: it selects context but does not prove membership, role, or permission. The server must establish that the verified user belongs to the selected company and has the permission required for the operation.

The database authorisation design maps the verified Supabase identity through PostgreSQL `auth.uid()`. A client-supplied user identifier must never replace the verified identity.

The server-side JWT verification mechanism, Supabase client construction, session refresh handling, error response format, and trusted database connection pattern remain technical design gates to be resolved before coding.

## 4. Tenant and database boundary

- Every company-owned record must be associated with an explicit `company_id`.
- PostgreSQL RLS is the authoritative tenant-isolation control.
- Application-level tenant filters and membership checks are additional safeguards; they do not replace RLS.
- RLS policies must bind access to the verified identity represented by `auth.uid()` and the user's membership/role in the row's company.
- Missing, invalid, or unverified identity and invalid company context fail closed.
- Privileged/service-role credentials must never be exposed to browser code or committed to the repository. Any privileged server-side use requires a narrowly scoped, documented justification and owner review.

Exact policy expressions, grants, database roles, and whether access uses a user-scoped Supabase client or a narrowly controlled server-side pattern remain open design details. They must be resolved before migrations or application code are written.

## 5. Company creation and Owner invariants

Company creation and assignment of its initial Owner must be atomic. The transaction must not leave a committed company without its initial Owner.

A company may have multiple Owners. An operation that could remove or demote an Owner must preserve at least one Owner. The approved protection is transactional row locking using `SELECT ... FOR UPDATE`, with the company/membership rows and lock ordering defined in the detailed database design. A pre-transaction application check alone is insufficient.

The transaction boundary, function/RPC implementation, lock target, retry behaviour, and database constraints are not yet selected. The implementation design must prove correctness under concurrent requests and rollback.

## 6. Logical application boundaries

The intended repository layout separates:
- `src/app/`: Next.js route and page composition;
- `src/components/`: reusable presentation components;
- `src/lib/auth/`: server-side authentication and identity helpers;
- `src/lib/db/`: database access and tenant-aware operations;
- `src/types/`: shared TypeScript types;
- `supabase/migrations/`: versioned database changes;
- `tests/`: unit, integration, and security tests;
- `.github/workflows/`: CI checks.

These are planned boundaries, not evidence that these modules or workflows exist. Keep server-only security logic out of client bundles.

## 7. Security and quality requirements

- Verify authentication server-side on every protected request.
- Authorise the verified user against the selected company and required role.
- Enforce tenant access again at the database RLS boundary.
- Validate untrusted inputs; use parameterised database access.
- Do not log tokens, secrets, or unnecessary sensitive company data.
- Test unauthorised access, cross-tenant reads/writes, invalid tokens, and Owner concurrency/rollback.
- Keep dependencies minimal; justify any addition.
- Report checks as passed only when executed and evidenced.

## 8. Deferred capabilities

The following are outside Phase 1 and require their own approved scope and acceptance criteria:
1. Workflow builder, including steps, inputs/outputs, approvals, exceptions, and escalations.
2. Markdown document generation, editing, preview, and export.
3. Document library and version history.
4. Optional GitHub integration for generated documents or workflows.

## 9. Decisions required before implementation

The project owner has approved the Phase 1 profile fields, Owner/Admin/Member permission matrix, and Phase 1 acceptance boundary in `PHASE_1_ACCEPTANCE.md`. The seven technical design gates remain subject to detailed specification and Team A review before any implementation decision:
- exact SQL schema, constraints, indexes, and same-tenant relationships;
- invitation data model and lifecycle, including expiry, identity/email matching, duplicate handling, acceptance, revocation, and race behaviour;
- Owner operations, transaction boundaries, lock target/order, and concurrency handling;
- JWT verification and server-side Supabase client strategy;
- exact RLS policies, grants, helper functions, and privileged-operation boundaries;
- deletion, retention, backup, and restore policy, with the approved design-only decisions recorded in `BACKUP_AND_DATA_RETENTION.md`;
- audit requirements, error handling, rate limiting, and acceptance-test/CI definitions.

No unresolved item may be silently filled by an agent or implementation contributor.
