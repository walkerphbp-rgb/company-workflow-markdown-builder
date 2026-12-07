# Netlify deployment

## Repository and branch

The production deployment uses the `main` branch.

## Build settings

The repository includes `netlify.toml`:

- Build command: `npm run build`
- Publish directory: `.next`
- Node.js: major version 22, selected by `.nvmrc`

Netlify automatically detects supported Next.js applications and applies its
maintained Next.js runtime adapter. Do not add a second static-site build,
`index.html`, a catch-all SPA rewrite, or a manually pinned legacy adapter.

## Required environment variables

Set these in Netlify site environment variables:

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `RESEND_API_KEY` — a Resend API key with permission to send email
- `EMAIL_FROM` — a sender using a domain verified in Resend, for example
  `Company Workspace <no-reply@yourdomain.com>`
- `APP_URL` — the public application origin:
  `https://markdown-builder.netlify.app`

All five variables must be available to **Functions**. Keep credentials secret
and never add them to GitHub, source files, build logs or client-prefixed
variables such as `NEXT_PUBLIC_*`.

After changing environment variables, trigger a new deployment so the deployed
server functions receive the updated values.

## Email verification

Production registration sends a verification email through the Resend REST API.
The sender domain must be verified in Resend DNS before messages can reach other
recipients.

Verification tokens are random, stored only as SHA-256 hashes, expire after
24 hours, and are single-use. The token is carried in the URL fragment so it is
not sent in the HTTP request. The resend endpoint returns the same public
response whether or not an unverified account exists, and limits new token
creation to one per minute per account. Keep all Resend credentials
server-only.

The Resend Free plan currently lists 3,000 emails per month and a 100-email
daily limit. Provider quotas and terms can change; do not enable paid overages.

## Deployment verification

A successful build only confirms that the application compiled. After
deployment, separately verify:

1. The home page loads.
2. The server can reach Turso using the production environment variables.
3. Registration sends a real verification email.
4. The verification link activates the account and can only be used once.
5. Sign-in and company profile operations work.

Do not use a production database for destructive tests. Use a separate test
database for any write or security test.
