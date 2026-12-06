# Tenant Isolation and Authentication Security

**Status:** Appwrite security design adaptation — draft for owner review. This defines the Appwrite Auth and TablesDB security design. It is not executable permission configuration or implementation authorization.

## 1. Security objective and Phase 1 boundary

A user authenticated for one company must not read, create, update or delete another company's data unless a separately approved cross-company capability is later designed. No such capability is approved.

Phase 1 includes company profiles, authenticated membership, Owner/Admin/Member roles, invitation onboarding, tenant isolation and Owner integrity safeguards. Departments, teams, organisational roles/responsibilities, policies, workflows, Markdown generation, document history and GitHub integration are deferred.

## 2. Authentication and identity

Appwrite Auth is the sole planned authentication provider.

For each protected server request:
1. Validate the Appwrite session using the documented server-side request-scoped SDK/session pattern.
2. Derive the Appwrite user ID from the verified session context.
3. Reject missing, malformed, expired, invalid or unverifiable sessions.
4. Never trust a user ID supplied in JSON, query parameters or headers.
5. Require verified email for invitation acceptance.
6. Do not maintain a parallel password store.

Exact SDK methods, session verification, token handling and request-client construction are OPEN — NOT VERIFIED and must be confirmed against current Appwrite documentation and a test project before implementation.

## 3. Request contract and X-Company-Id

Protected company-scoped requests use:
- Appwrite-authenticated session context;
- X-Company-Id identifying the requested company.

Both the session and company header must be validated. X-Company-Id is a selector only. It is not:
- proof of company membership;
- proof of Owner/Admin/Member role;
- a permission claim;
- authority to switch tenants.

For every protected request:
1. Authenticate the Appwrite user.
2. Validate the requested company identifier.
3. Retrieve that user's membership for the company.
4. Reject absent or inactive membership.
5. Derive the role from the authoritative membership row.
6. Check the role against the operation.
7. Apply the appropriate Appwrite permission and server-side checks.

Reject missing or malformed company context where required. Never silently fall back to a default company. Keep context request-scoped and prevent leakage across concurrent requests.

## 4. TablesDB Row Security and permissions

Appwrite TablesDB uses table permissions plus row permissions with Row Security enabled. These controls are not SQL policies and must not be documented as equivalent to a different database's row-level security model.

Required controls:
- Enable Row Security on every company-owned table.
- Default deny: no access unless explicitly granted.
- Avoid broad table-level read/write grants.
- Use company-scoped row permissions for authorized records.
- Do not grant public/anyone access to tenant data.
- Restrict invitation token hashes, invitation slots and security-state records from ordinary client access.
- Check membership and role again in server operations.
- Ensure permission changes revoke stale access after membership removal or role changes.

Appwrite table-level and row-level permissions are additive. A table-level grant may therefore make a row accessible despite an intended narrower row policy. Permission design must inspect all grants together and test direct SDK access, not just application routes.

The exact permission strings, role/team mapping, row permission update methods, and supported permission limits are OPEN — NOT VERIFIED.

## 5. Role and company membership enforcement

Company roles are Owner, Admin and Member:
- Owner: profile read/edit, invitation create/revoke, and explicitly protected ownership/membership operations.
- Admin: profile read/edit and Member invitation create/revoke; no role changes, member removal, or Owner management.
- Member: profile read only; no invitation management.

The server must obtain the role from the company_memberships record. Never trust role values supplied by the browser or embedded in an unverified custom claim.

A pending invitation is not membership and grants no company data access.

## 6. Server SDK and API-key boundary

Two access patterns are distinguished:

**User-scoped operations**
- Use a request-scoped Appwrite client associated with the authenticated user's session/JWT.
- Preserve Appwrite resource-permission enforcement.
- Do not share mutable user-session clients between requests.

**Privileged server operations**
- Use an API key only for a narrow operation that cannot safely be performed with the user-scoped path.
- Authenticate and authorize the caller independently before using the key.
- Constrain the operation to the verified user and selected company.
- Keep keys in server-only environment variables.
- Never expose keys in client bundles, public environment variables, source control, logs, error responses or generated Markdown.
- Record security-sensitive privileged actions without logging tokens or secrets.

Appwrite documents that API-key-authenticated server requests bypass resource permissions. Therefore, permission bypass must never be mistaken for authorization. Exact scopes and required API-key capabilities must be reviewed before provisioning.

## 7. Invitation security

Approved Gate 2 rules:
- Only Owners and Admins create/revoke invitations.
- Owner may invite Admin or Member; Admin may invite Member only.
- Member cannot invite.
- Invitation cannot grant Owner.
- Seven-day expiry.
- Normalize email by trim and lowercase.
- Acceptance requires an authenticated Appwrite identity with verified email matching the stored normalized email.
- Token is 32 cryptographically random bytes; store SHA-256 hash only.
- One active pending invitation per company/normalized email.
- Active members cannot be invited.
- Re-invitation invalidates old token.
- States: PENDING, ACCEPTED, REVOKED, EXPIRED.

Manual delivery is used for the $0 design: inviter verifies recipient address and sends the one-time copyable link using an existing email account. Token is in URL fragment, never query string. Reject missing, empty or malformed fragment tokens. Clear fragment from history after capture, retain token in memory only, and never log raw URL/token. Do not carry token through authentication redirects; recipient reopens original link after sign-in.

Acceptance and revocation must update invitation state and invitation slot transactionally. Membership insert must be in the same transaction as acceptance. Role comes only from the stored invitation. Exact concurrency guarantees remain unverified until real-project tests.

## 8. Company creation and Owner integrity

Company creation and initial Owner assignment must commit atomically or both roll back.

Multiple Owners are allowed. An active company must always retain at least one Owner.

Appwrite does not provide pessimistic SQL row-lock semantics. Proposed design uses a company-scoped security-state guard row that every Owner-changing transaction updates alongside membership records. The commit-conflict and retry model must be verified against a real Appwrite project.

Every Owner operation must:
1. Authenticate the caller.
2. Verify current company membership and Owner authority.
3. Read current Owner/membership state.
4. Stage a guard-row mutation and required membership mutations in one transaction.
5. Commit atomically.
6. On conflict, re-read current state and re-authorize/revalidate before a bounded retry.
7. Reject any result that would leave zero active Owners.

Application-only count checks are insufficient.

## 9. Permission reconciliation and revocation

Membership or role changes may require updating row permissions on company-owned records. The design must define:
- which rows receive company-member read permissions;
- which roles receive write permissions;
- how invitations and sensitive rows remain restricted;
- how removed members lose access;
- how Admin-to-Member or Owner-to-Admin changes remove old grants;
- how partial permission-update failure is detected and repaired.

Do not assume changing a membership record automatically changes permissions on all company rows. This is an OPEN verification item. Prefer a small, auditable permission strategy over per-record grants if supported, but do not assume Appwrite team/role semantics without verifying them.

## 10. Required security tests

Before release, tests must demonstrate:
- unauthenticated, expired and invalid Appwrite sessions are denied;
- client-supplied user IDs and roles are ignored/rejected;
- missing/malformed X-Company-Id is denied where required;
- a user cannot access a company without active membership;
- changing X-Company-Id cannot cross tenant boundaries;
- direct TablesDB SDK access is denied when row permissions do not allow it;
- table-level grants do not accidentally widen access;
- Member cannot edit profile or manage invitations;
- Admin cannot change roles, remove members or manage Owners;
- pending invitations grant no access;
- invitation acceptance is bound to verified email and stored role;
- API-key operations perform independent authorization;
- membership removal and role changes revoke stale row access;
- company creation and initial Owner assignment are atomic;
- last-Owner and concurrent ownership tests preserve the invariant;
- API keys and tokens are absent from client assets, repository, logs and error responses.

Tests must use isolated data and must not depend on production credentials or production data.

## 11. OPEN — NOT VERIFIED before build

1. Exact Appwrite Auth session/JWT verification and request-scoped SDK pattern.
2. Exact Table/Row Security settings and permission expressions for every table.
3. Additive permission interactions and table-level default settings.
4. Safe permission reconciliation after role changes and membership removal.
5. API-key scopes and the exact server operations requiring bypass.
6. Invitation-slot uniqueness and transaction race behaviour.
7. Shared security-state guard effectiveness for concurrent Owner changes.
8. Transaction conflict, rollback, retry and idempotency behaviour.

A real isolated Appwrite project is required to verify platform behaviour before implementation approval. No such project has been created and no tests have been run.

## 12. Explicit boundary

This is a design document. No Appwrite account/project creation, permission configuration, API keys, B2 configuration, application code, database/table creation, or deployment is authorized by this document update.
## 13. Explicit role-to-access and permission reconciliation contract

The following is the intended logical mapping, not a claim that the exact Appwrite permission syntax or grant limits have been verified.

| Resource/operation | Owner | Admin | Member |
|---|---|---|---|
| Company profile read | Allow | Allow | Allow |
| Company profile update | Allow | Allow | Deny |
| Create Member invitation | Allow | Allow | Deny |
| Create Admin invitation | Allow | Deny | Deny |
| Revoke Member invitation | Allow | Allow | Deny |
| Revoke Admin invitation | Allow | Deny | Deny |
| Membership role changes/removal/Owner management | Protected Owner-only operation | Deny | Deny |
| Invitation token hashes, invitation slots, security-state records | No ordinary direct client access; narrowly mediated server access only | Same | Same |

For each request, the server-side role/action check is mandatory even when a TablesDB row permission appears to allow the operation. Conversely, an application-level allow must not override a TablesDB denial on a user-scoped path. Privileged API-key paths require independent authorization because API-key access can bypass resource permissions.

Permission reconciliation requirements:
1. Define the complete row/table grants for each resource and role before implementation.
2. On role change or membership removal, identify every affected row/grant, not only the membership row.
3. Remove obsolete grants before treating the access change as complete.
4. If a multi-row permission update partially fails, fail closed for the affected operation, record a safe audit event, and run a defined reconciliation/recovery process before restoring access.
5. Verify both application-route access and direct client SDK access after each change.
6. Ensure table-level grants do not reintroduce access that row-level grants were intended to restrict.

Required negative tests include direct SDK reads/writes for a non-member, Member profile update, Admin role change/removal, former-member access after removal, Admin access after downgrade to Member, and cross-company identifier substitution. Required positive tests confirm remaining authorized members retain only their intended access.

The exact permission definitions, update ordering, partial-failure recovery and revocation behaviour remain OPEN — NOT VERIFIED.

## 14. Separate test-project authorization

A real isolated Appwrite project is required for empirical platform verification, but its creation or use is not authorized by this document or by the documentation amendment. Obtain separate explicit owner authorization before creating or using any Appwrite test account/project. Until then, all platform-specific permission, SDK and transaction outcomes remain OPEN — NOT VERIFIED.
