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
- Company profile create/list/edit interface.
- Server-side TablesDB repository and authenticated owner-only API routes.
- Built-in Node test suite for company profile validation.

Company profile create/list/edit now uses the server-side TablesDB API. Configure `APPWRITE_DATABASE_ID`, `APPWRITE_COMPANIES_TABLE_ID` and a server-only `APPWRITE_API_KEY`. The `companies` table must contain `name` (required), `description` (optional), `industry` (optional) and `owner_user_id` (required, indexed). Enable Row Security and do not grant broad client table permissions. The server filters list queries by the verified user's ID and checks immutable `owner_user_id` before updates. This initial slice supports the creating Owner only; shared Owner/Admin/Member access, invitations, and company provisioning across Appwrite Teams are not implemented yet. Do not treat Appwrite connection as live-tested until configured and exercised.

## Environment variables

See `.env.example`. Appwrite API keys are used only by the server-side company profile store; keep the key in `.env.local` and never expose it through `NEXT_PUBLIC_*`. Never add secrets to `NEXT_PUBLIC_*`, commit real credentials, or paste them into chat.

## Development

- `npm run dev` — local development
- `npm run typecheck` — TypeScript check
- `npm test` — company profile validation tests
- `npm run build` — production build

All work is currently on `milestone-1-foundation`. No production deployment is configured.
