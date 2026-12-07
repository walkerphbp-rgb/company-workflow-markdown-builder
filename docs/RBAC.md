# Role-Based Access Control (RBAC)

**Status:** Current Phase 1 application authorization contract.

## Permission matrix

| Capability | Owner | Admin | Member |
|---|---|---|---|
| View company profile | Allow | Allow | Allow |
| Edit company profile | Allow | Allow | Deny |
| Invite Member | Allow | Allow | Deny |
| Invite Admin | Allow | Deny | Deny |
| Revoke Member invitation | Allow | Allow | Deny |
| Revoke Admin invitation | Allow | Deny | Deny |
| Change member roles | Owner only | Deny | Deny |
| Remove Member | Allow | Allow only if target is Member | Deny |
| Remove/demote Owner | Owner only, subject to last-Owner safeguard | Deny | Deny |
| Grant Owner by invitation | Deny | Deny | Deny |

All permissions are company-scoped. The role is read from the active membership row, never supplied by the client.

## Invitation rules

- Owner may invite Admin or Member.
- Admin may invite Member only.
- Member cannot invite or revoke.
- Invitations expire after seven days.
- Acceptance requires a signed-in, email-verified user whose email matches the invitation.
- Invitation role comes from the stored record.
- Membership creation and invitation acceptance are transactional.

## Owner integrity

Multiple Owners are allowed. An active company must retain at least one active Owner. Owner role changes/removal and the security-state owner count are updated in the same write transaction. A change that would leave zero active Owners is rejected.

## Verification

The matrix is the intended server-side contract. Runtime, concurrency and route-level tests have not yet been executed.
