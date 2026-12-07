import "server-only";

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient, type Client } from "@libsql/client";

type DatabaseGlobal = typeof globalThis & {
  __companyWorkspaceDb?: Client;
  __companyWorkspaceSchema?: Promise<void>;
};

const globalWithDb = globalThis as DatabaseGlobal;

const schema = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    email_verified_at TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','DISABLED')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id)",
  "CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at)",
  `CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    industry TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PROVISIONING','ACTIVE','SUSPENDED','RECOVERY')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS company_memberships (
    company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','MEMBER')),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
    created_at TEXT NOT NULL,
    PRIMARY KEY(company_id, user_id)
  )`,
  "CREATE INDEX IF NOT EXISTS memberships_user_idx ON company_memberships(user_id, status)",
  `CREATE TABLE IF NOT EXISTS company_security_state (
    company_id TEXT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
    lifecycle_state TEXT NOT NULL CHECK (lifecycle_state IN ('PROVISIONING','ACTIVE','SUSPENDED','RECOVERY')),
    owner_count INTEGER NOT NULL DEFAULT 0 CHECK (owner_count >= 0),
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS invitations (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    email TEXT NOT NULL COLLATE NOCASE,
    role TEXT NOT NULL CHECK (role IN ('ADMIN','MEMBER')),
    token_hash TEXT NOT NULL UNIQUE,
    created_by TEXT NOT NULL REFERENCES users(id),
    expires_at TEXT NOT NULL,
    accepted_at TEXT,
    revoked_at TEXT,
    created_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS invitations_company_idx ON invitations(company_id, email)",
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS audit_company_date_idx ON audit_logs(company_id, created_at)",
  "CREATE TABLE IF NOT EXISTS email_verification_tokens (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)",
  `CREATE TABLE IF NOT EXISTS login_attempts (
    email_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 0,
    window_started_at TEXT NOT NULL,
    locked_until TEXT
  )`
];

export function getDatabase(): Client {
  if (!globalWithDb.__companyWorkspaceDb) {
    const remoteUrl = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;

    if (process.env.NODE_ENV === "production" && !remoteUrl) {
      throw new Error("TURSO_DATABASE_URL must be configured in production.");
    }

    if (remoteUrl && !authToken) {
      throw new Error("TURSO_AUTH_TOKEN must be configured with TURSO_DATABASE_URL.");
    }

    if (remoteUrl) {
      globalWithDb.__companyWorkspaceDb = createClient({ url: remoteUrl, authToken });
    } else {
      const filename = resolve(process.env.SQLITE_DATABASE_PATH || "./data/company-workflow.sqlite");
      mkdirSync(dirname(filename), { recursive: true });
      globalWithDb.__companyWorkspaceDb = createClient({ url: `file:${filename}` });
    }
  }

  return globalWithDb.__companyWorkspaceDb;
}

export async function initializeDatabase(): Promise<void> {
  if (!globalWithDb.__companyWorkspaceSchema) {
    globalWithDb.__companyWorkspaceSchema = getDatabase()
      .batch(schema.map((sql) => ({ sql, args: [] })), "write")
      .then(() => undefined)
      .catch((error) => {
        globalWithDb.__companyWorkspaceSchema = undefined;
        throw error;
      });
  }

  await globalWithDb.__companyWorkspaceSchema;
}
