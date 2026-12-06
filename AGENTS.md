# AGENTS.md

## Project purpose

Build the Company Profiles & Workflow-to-Markdown Builder within the project-owner-approved scope. The repository uses Next.js, TypeScript, Supabase Auth, PostgreSQL with Row-Level Security (RLS), and GitHub Actions.

## Authority and change control

- Treat the root `README.md` and the approved project decisions as the baseline.
- Do not change the approved stack, tenant model, authentication design, RLS boundary, Owner rules, or project scope without explicit project-owner approval.
- Keep changes minimal and directly tied to an approved requirement. Do not add speculative features, dependencies, services, paid infrastructure, or deployment steps.
- Until the five Phase 1 design documents and acceptance criteria have been reviewed, do not begin feature implementation or live integration.
- Do not claim a check, test, migration, deployment, or security property has passed unless it was actually run and its evidence is available.

## Authentication and request context

- Authenticate requests with a Bearer token issued by Supabase Auth.
- Verify the JWT server-side using the approved Supabase verification mechanism before using its identity.
- Map the verified identity to PostgreSQL through `auth.uid()`; never accept a caller-supplied user ID as authenticated identity.
- Treat `X-Company-Id` only as request-scoped tenant selection. Validate membership and required role for the verified user on every request.
- Missing, malformed, expired, or unverifiable authentication, invalid company context, and failed membership checks must fail closed.
- Do not place service-role credentials or other privileged secrets in client-side code.

## Tenant isolation and database access

- PostgreSQL RLS is the authoritative tenant-isolation boundary; application-layer filters are additional safeguards, not substitutes.
- Every company-owned table and query must be designed and tested for tenant scoping.
- Never disable, bypass, or weaken RLS to make application code work.
- Privileged database access must remain server-side, narrowly scoped, and explicitly justified; do not expose service-role credentials.
- Add negative security tests proving that a user from one company cannot read or mutate another company's data.

## Company and Owner invariants

- Company creation and assignment of the initial Owner must occur atomically in one transaction.
- A company must not be left committed without its initial Owner.
- Support multiple Owners.
- Prevent removal or demotion of the last Owner with transactional protection using `SELECT ... FOR UPDATE` as approved.
- Test concurrent ownership changes and rollback behaviour; do not rely only on a pre-transaction application check.

## Secure engineering

- Never commit secrets, access tokens, private keys, production data, database dumps, or personal information.
- Keep environment files containing secrets out of version control; provide only clearly fake examples if examples are later approved.
- Validate and constrain untrusted input at server boundaries. Avoid logging JWTs, credentials, or sensitive company data.
- Use parameterised database access and safe output handling.
- Review dependency additions for necessity and maintenance/security impact before introducing them.
- Preserve accessibility, data integrity, and existing security controls when changing code.

## Documentation and verification

- Keep documentation consistent with the implementation; clearly label planned behaviour versus implemented behaviour.
- The planned Phase 1 documents are `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/TENANT_ISOLATION.md`, `docs/RBAC.md`, and `docs/PHASE_1_ACCEPTANCE.md`.
- Before implementation, review those documents and obtain project-owner approval of the acceptance criteria.
- Add tests for normal behaviour, unauthorised access, cross-tenant access, invalid tokens, and Owner invariants as relevant to each approved change.
- Run the narrowest relevant checks first, then the full required suite. Report exact commands and outcomes; distinguish not-run from passed.
- GitHub Actions should run the agreed checks once workflow configuration is approved. Do not imply CI exists merely because its directory is present.

## Current repository stage

The initial repository foundation contains documentation and empty directory placeholders only. There is no application implementation, schema, migration, configured CI workflow, or deployment setup yet. Do not treat placeholders as working features.
