import "server-only";

import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase } from "@/lib/sqlite";

const COOKIE_NAME = "company_workspace_session";
const SESSION_DAYS = 14;

export type AuthUser = { id: string; email: string; name: string; emailVerification: boolean };

function nowIso() { return new Date().toISOString(); }
function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

export function hashPassword(password: string): string {
  if (password.length < 12 || password.length > 256) throw new Error("PASSWORD_POLICY");
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const parts = encoded.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  try {
    const expected = Buffer.from(parts[2], "hex");
    const actual = scryptSync(password, Buffer.from(parts[1], "hex"), expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch { return false; }
}

export async function createUser(emailInput: string, nameInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const name = nameInput.trim().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("INVALID_INPUT");
  const id = randomUUID();
  const now = nowIso();
  const db = getDatabase();
  try {
    db.prepare("INSERT INTO users (id,email,name,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)")
      .run(id, email, name, hashPassword(password), now, now);
  } catch { throw new Error("ACCOUNT_EXISTS"); }
  const verificationToken = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO email_verification_tokens (user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?)")
    .run(id, hashToken(verificationToken), new Date(Date.now() + 86400000).toISOString(), now);
  return { user: { id, email, name, emailVerification: false }, verificationToken };
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400000);
  getDatabase().prepare(
    "INSERT INTO sessions (id,user_id,token_hash,expires_at,created_at,last_seen_at) VALUES (?,?,?,?,?,?)"
  ).run(randomUUID(), userId, hashToken(token), expires.toISOString(), now.toISOString(), now.toISOString());
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const now = nowIso();
  const row = getDatabase().prepare(`
    SELECT u.id, u.email, u.name, u.email_verified_at, s.id AS session_id
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'ACTIVE'
  `).get(hashToken(token), now) as { id: string; email: string; name: string; email_verified_at: string | null; session_id: string } | undefined;
  if (!row) return null;
  getDatabase().prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").run(now, row.session_id);
  return { id: row.id, email: row.email, name: row.name, emailVerification: Boolean(row.email_verified_at) };
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) getDatabase().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  cookieStore.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

export function authenticate(emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const db = getDatabase();
  const now = new Date();
  const key = hashToken(email);
  const attempt = db.prepare("SELECT attempts, window_started_at, locked_until FROM login_attempts WHERE email_key = ?")
    .get(key) as { attempts: number; window_started_at: string; locked_until: string | null } | undefined;
  if (attempt?.locked_until && attempt.locked_until > now.toISOString()) throw new Error("RATE_LIMITED");
  const user = db.prepare("SELECT id,email,name,password_hash,status FROM users WHERE email = ? COLLATE NOCASE")
    .get(email) as { id: string; email: string; name: string; password_hash: string; status: string } | undefined;
  const valid = Boolean(user && user.status === "ACTIVE" && verifyPassword(password, user.password_hash));
  if (!valid) {
    const withinWindow = attempt && now.getTime() - Date.parse(attempt.window_started_at) < 15 * 60 * 1000;
    const attempts = withinWindow ? attempt.attempts + 1 : 1;
    const lockedUntil = attempts >= 8 ? new Date(now.getTime() + 15 * 60 * 1000).toISOString() : null;
    db.prepare(`INSERT INTO login_attempts (email_key,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
      ON CONFLICT(email_key) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
      .run(key, attempts, withinWindow ? attempt.window_started_at : now.toISOString(), lockedUntil);
    throw new Error(lockedUntil ? "RATE_LIMITED" : "INVALID_CREDENTIALS");
  }
  db.prepare("DELETE FROM login_attempts WHERE email_key = ?").run(key);
  return { id: user!.id, email: user!.email, name: user!.name };
}

export function verifyEmailToken(token: string): boolean {
  const db = getDatabase();
  const now = nowIso();
  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db.prepare("SELECT user_id FROM email_verification_tokens WHERE token_hash=? AND expires_at>?")
      .get(hashToken(token), now) as { user_id: string } | undefined;
    if (!row) { db.exec("ROLLBACK"); return false; }
    db.prepare("UPDATE users SET email_verified_at=?,updated_at=? WHERE id=?").run(now, now, row.user_id);
    db.prepare("DELETE FROM email_verification_tokens WHERE user_id=?").run(row.user_id);
    db.exec("COMMIT");
    return true;
  } catch (error) { db.exec("ROLLBACK"); throw error; }
}
