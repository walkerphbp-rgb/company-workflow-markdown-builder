# Company Profiles & Workflow-to-Markdown Builder

A multi-tenant company workspace. Phase 1 is focused on secure company profiles, membership and Owner/Admin/Member access.

## Stack

- Next.js App Router + TypeScript
- Appwrite Auth
- Appwrite Cloud TablesDB (company data; setup pending)
- Backblaze B2 (future separately governed encrypted backups and exports)

Supabase, PostgreSQL and RLS are not part of this project.

## Run locally

1. Install Node.js 22 or later.
2. Copy `.env.example` to `.env.local`.
3. Set `APPWRITE_ENDPOINT` and `APPWRITE_PROJECT_ID` for the isolated Appwrite test project.
4. Install dependencies with `npm install`.
5. Start the app with `npm run dev`.

Open http://localhost:3000.

## Current implementation

- Next.js application scaffold.
- Server-side Appwrite email/password sign-in.
- HttpOnly session cookie and session lookup/logout routes.
- Basic authenticated workspace screen.
- Company profile domain types and input validation (name, description and industry limits).
- Built-in Node test suite for company profile validation.

Company creation, membership, invitations, database access and row permissions are not yet connected. The Appwrite database and tables must exist before those features can be enabled. Do not treat the placeholder company panel as persisted functionality.

## Environment variables

See `.env.example`. Appwrite API keys are not needed for the current sign-in flow. Never add secrets to `NEXT_PUBLIC_*`, commit real credentials, or paste them into chat.

## Development

- `npm run dev` — local development
- `npm run typecheck` — TypeScript check
- `npm test` — company profile validation tests
- `npm run build` — production build

All work is currently on `milestone-1-foundation`. No production deployment is configured.
