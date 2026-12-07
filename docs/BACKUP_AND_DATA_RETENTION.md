# Phase 1 Backup, Restore and Data Retention Policy

**Status:** Design only. No B2 bucket, credentials, backup job, transfer, deletion rule or restore operation is configured or authorized.

## 1. Scope and separation

- The live production database is planned as Turso-hosted SQLite-compatible libSQL.
- Netlify hosts the application; its ephemeral filesystem is not a database or backup destination.
- Backblaze B2 is reserved for separately governed encrypted database backups.
- Existing B2 files are unrelated and must remain untouched.
- Backup lifecycle and live application data lifecycle are separate controls.

## 2. Backup targets

- Daily logical database backup.
- Retain latest 7 daily restore points.
- Retain 4 weekly restore points in addition to the daily set.
- No monthly archive by default.
- Encrypt backup data before upload.
- Use dedicated backup encryption keys and restricted B2 credentials.
- Keep B2 lifecycle deletion disabled until integrity and restore tests pass.

These are design targets, not an implemented backup service. Before implementation, verify Turso export/consistency options, execution scheduling, B2 storage and transaction limits, download/egress costs, and the complete workload against the $0 constraint. Stop if the design requires paid usage.

## 3. Restore objectives

| Measure | Target |
|---|---|
| Recovery Point Objective | Up to 24 hours |
| Recovery Time Objective | Within 1 business day |

These are objectives, not guarantees. Restore tests must verify checksums, schema state, users, memberships, company ownership and tenant isolation. Restore into a separate test environment before any production recovery.

## 4. Authorization boundary

No B2 credentials, bucket, lifecycle policy, upload/download, backup scheduler or restore process is authorized by this design. Each requires separate explicit owner approval. Never store backup keys or database credentials in Git or client code.
