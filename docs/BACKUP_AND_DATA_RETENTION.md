# Phase 1 Backup, Restore and Data Retention Policy

**Status:** Project-owner-approved technical design only. This document does not authorise B2 provisioning, backup jobs, data transfer, database changes, deletion features, or paid services.

## 1. Scope and separation

This policy defines proposed backup and data-lifecycle requirements for the future Phase 1 application.

- The user's existing Backblaze B2 files are unrelated and must remain untouched.
- Database backups are a separate future use of B2 and, if adopted, must use a dedicated bucket with its own access controls and retention policy.
- Application data lifecycle and backup lifecycle are separate controls. Deleting a live application record does not immediately erase copies in retained backups.
- No bucket, credentials, lifecycle rule, backup job, or transfer is currently authorised or implied by this design.

## 2. Backup retention target

The approved design target is:

- Produce one logical database backup each day.
- Retain the latest 7 daily restore points.
- Retain 4 weekly restore points in addition to the daily set (up to 11 retained restore points in total).
- No monthly archive by default.
- Encrypt backup data before upload.
- Use a dedicated backup key, restricted to the backup process and never exposed in browser/client code.
- Keep B2 lifecycle deletion disabled until backup integrity and restore tests have passed.

The backup bucket must be separate from existing B2 files. Access should be least-privilege and limited to the required backup/restore operators and process. Backup files and keys must not be committed to the repository or written to application logs.

**Cost and feasibility constraint:** All future operation must remain within the project owner's $0 boundary. Supabase Free does not include automatic database backups; its documentation recommends regular logical exports using the Supabase CLI and maintaining off-site backups. Therefore, the proposed daily schedule is a design target, not evidence of an available automatic free-tier facility. Before implementation, verify that the export schedule, execution environment, storage volume, B2 usage, and restore path can all operate at $0. If not, do not enable a paid plan, paid scheduler, or other chargeable service; return the constraint for a separate decision.

## 3. Restore objectives and verification

Initial design targets:

| Measure | Target |
|---|---|
| Recovery Point Objective (RPO) | No more than 24 hours of data loss |
| Recovery Time Objective (RTO) | Restore within 1 business day |

These are objectives, not guaranteed service levels. They depend on successful daily backup creation, backup availability, and a tested restore procedure.

Restore requirements:

1. Prefer restoring into a separate test project/environment first; do not overwrite active production state during routine verification.
2. Verify backup integrity before restore, using a recorded checksum or equivalent integrity check.
3. Verify restored schema and migration/version state.
4. Verify company records, memberships, role assignments, and company/Owner integrity.
5. Verify RLS is enabled and the relevant policies and grants behave as designed, including negative cross-tenant tests.
6. Record the backup identifier, timestamp, checksum, restore date, test environment, and outcome without recording secrets.
7. Run restore tests quarterly and after material changes to the backup or restore process.

A backup is not considered verified until a restore test succeeds. If the $0 environment cannot support a separate restore target, do not overwrite a live database as a substitute; record the limitation and obtain a separate decision.

## 4. Phase 1 application data deletion policy

Phase 1 will not provide:

- a company deletion feature;
- an in-app account deletion feature; or
- automatic cascade deletion of company data.

Additional requirements:

- Membership removal must preserve the transactional last-Owner invariant. Removal must not leave an active company without an Owner.
- Invitation tokens must be stored only as hashes, never as plaintext tokens.
- Revocation must immediately make an invitation unusable.
- Expired or revoked invitations must be rejected during acceptance, including concurrent acceptance/revocation attempts.
- Pending invitations grant no company data access.
- Retain only the minimum membership, invitation, and security/accountability records needed for the documented purpose. Exact retention periods and lawful basis remain to be specified before implementing deletion or archival workflows.
- Do not delete or cascade-delete company records merely because a user is removed or an Auth account changes state.
- Any future company/account deletion workflow must specify authorisation, last-Owner handling, dependent records, legal/privacy obligations, audit evidence, backup expiry, and recovery implications before implementation.

Deletion from the live database must never be described as immediate erasure from all retained backups. Backup expiry follows the separately approved backup retention policy.

## 5. B2 lifecycle and immutability boundary

No B2 lifecycle deletion rule is approved or configured. B2 retains prior file versions by default unless lifecycle rules or explicit deletion change that behaviour; lifecycle rules can permanently delete older versions. Any future lifecycle configuration must be scoped to the dedicated backup bucket and tested against the approved retention schedule.

Object Lock is not approved for this project at this stage. Do not enable it as part of this documentation decision.

## 6. Implementation and verification gates

Before any implementation is separately authorised, the design must be checked against:

- the current Supabase plan's backup/export capabilities;
- a demonstrably $0 daily export/scheduling method;
- expected database and backup sizes and B2 charges;
- secure key generation, storage, rotation and recovery;
- least-privilege B2 access;
- backup integrity and restore procedure;
- quarterly restore evidence;
- documented retention and deletion requirements.

This document records design only. It does not establish that backups, encryption, restore tests, lifecycle controls, or deletion safeguards have been implemented.
