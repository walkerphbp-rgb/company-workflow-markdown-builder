# Project instructions

## Product and stack

Build the Company Profiles & Workflow-to-Markdown Builder. The approved Phase 1 scope is company profiles, authentication, company membership, Owner/Admin/Member roles, invitations and tenant isolation.

Stack: Next.js, TypeScript, Appwrite Auth, Appwrite Teams and Appwrite Cloud TablesDB. Backblaze B2 is reserved for a separately governed future backup/export design. Do not introduce Supabase, PostgreSQL or RLS.

## Working approach

- Prefer the smallest working implementation.
- Build and test instead of repeatedly re-reviewing settled decisions.
- Do not add deferred features, unnecessary dependencies or paid services.
- Keep all development on the current feature branch until the owner chooses otherwise.
- Do not claim tests or platform behaviour passed unless actually executed.
- Keep secrets out of source, client bundles, logs and chat.
- Use server-side authorization for every protected company operation. A company ID supplied by the client is only a selector, never proof of membership.
- Treat API-key-authenticated Appwrite operations as privileged; independently authorize the user before using them.
- Never expose Appwrite API keys in browser code or NEXT_PUBLIC_ variables.

## Phase 1 boundaries

Included: sign-in, company profile create/view/edit, tenant isolation, membership roles, invitations and Owner safeguards.

Deferred: departments, workflow authoring, Markdown generation/export, document library/version history and GitHub content integration.

No production changes, B2 operations, deployment, paid upgrades or work outside Phase 1 without separate owner authorization.
