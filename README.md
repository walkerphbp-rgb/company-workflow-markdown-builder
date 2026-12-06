# Company Profiles & Workflow-to-Markdown Builder

A multi-tenant application for creating company profiles, defining organisational context and workflows, and producing Markdown documents. This repository is at the foundation stage: it contains project guidance and planned directory placeholders only. Application code, migrations, workflows, and deployment configuration have not yet been implemented.

## Approved architecture

- **Web application:** Next.js with TypeScript.
- **Authentication:** Supabase Auth. Requests carry a Bearer access token; the server verifies the Supabase JWT before treating the caller as authenticated.
- **Database:** PostgreSQL with Row-Level Security (RLS).
- **Tenant selection:** `X-Company-Id` is request-scoped company context. It is not proof of membership or authorisation.
- **Identity mapping:** database policies use the verified Supabase identity mapped through `auth.uid()`.
- **Tenant isolation:** company-owned data is protected by tenant-scoped RLS policies. Application checks supplement, but do not replace, database enforcement.
- **Company onboarding:** creating a company and assigning its initial Owner must be atomic. A partially created company without its initial Owner must not be possible.
- **Ownership:** a company may have multiple Owners. Changes that could remove the last Owner must be protected transactionally, including row locking with `SELECT ... FOR UPDATE` as approved.

## Security invariants

1. Never trust a client-supplied `X-Company-Id` without verifying that the authenticated user is authorised for that company.
2. Never accept an unverified JWT or a user identity supplied in request data as authentication.
3. Enforce tenant boundaries in PostgreSQL RLS; test attempts to read or modify another tenant's records.
4. Keep privileged credentials server-side. Never expose a Supabase service-role key or other secret to browser code, source control, logs, or generated Markdown.
5. Keep company creation and initial Owner assignment in one transaction.
6. Preserve at least one Owner for every active company; use the approved transactional locking approach for concurrent ownership changes.
7. Fail closed when authentication, company context, membership, or policy checks are missing or invalid.

## Planned repository layout

```text
.
├── .github/workflows/       # GitHub Actions checks (to be implemented)
├── docs/                    # Approved architecture and acceptance documents
├── src/
│   ├── app/                 # Next.js App Router
│   ├── components/          # Shared UI components
│   ├── lib/
│   │   ├── auth/            # Server-side authentication helpers
│   │   └── db/              # Database access helpers
│   └── types/               # Shared TypeScript types
├── supabase/migrations/     # Versioned database migrations
└── tests/
    ├── integration/
    ├── security/
    └── unit/
```

Directories currently contain placeholders only; this layout does not imply that application behaviour or infrastructure is already implemented.

## Phase 1 documentation

The planned design documents are:

- `docs/ARCHITECTURE.md`
- `docs/DATA_MODEL.md`
- `docs/TENANT_ISOLATION.md`
- `docs/RBAC.md`
- `docs/PHASE_1_ACCEPTANCE.md`
- `docs/BACKUP_AND_DATA_RETENTION.md`

These documents must be reviewed against the approved architecture before feature implementation. Their absence is not permission to infer or silently expand requirements.

## Development status and boundaries

- Foundation documentation and directory placeholders only.
- No application implementation, database schema, migrations, secrets, live Supabase configuration, CI workflow, or deployment configuration is included yet.
- Do not deploy or connect to a live database as part of documentation or scaffolding work.
- Any material change to the approved stack, tenant model, authentication flow, RLS boundary, Owner rules, or scope requires explicit project-owner approval.

## Getting started

Implementation setup instructions will be added after the project design documents and acceptance criteria have been reviewed and approved.
