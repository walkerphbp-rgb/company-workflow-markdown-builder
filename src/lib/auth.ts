import "server-only";

import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase, initializeDatabase } from "@/lib/sqlite";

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
  await initializeDatabase();
  const email = emailInput.trim().toLowerCase();
  const name = nameInput.trim().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("INVALID_INPUT");
  const id = randomUUID();
  const now = nowIso();
  const verificationToken = randomBytes(32).toString("base64url");
  const tx = await getDatabase().transaction("write");
  try {
    await tx.execute({
      sql: "INSERT INTO users (id,email,name,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)",
      args: [id, email, name, hashPassword(password), now, now]
    });
    await tx.execute({
      sql: "INSERT INTO email_verification_tokens (user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?)",
      args: [id, hashToken(verificationToken), new Date(Date.now() + 86400000).toISOString(), now]
    });
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    if (String(error).toLowerCase().includes("unique")) throw new Error("ACCOUNT_EXISTS");
    throw error;
  }
  return { user: { id, email, name, emailVerification: false }, verificationToken };
}

export async function createEmailVerificationToken(emailInput: string): Promise<string | null> {
  await initializeDatabase();
  const email = emailInput.trim().toLowerCase();
  const now = new Date();
  const tx = await getDatabase().transaction("write");
  try {
    const userResult = await tx.execute({
      sql: "SELECT id,email_verified_at FROM users WHERE email=? COLLATE NOCASE",
      args: [email]
    });
    const user = userResult.rows[0] as unknown as { id: string; email_verified_at: string | null } | undefined;
    if (!user || user.email_verified_at) {
      await tx.rollback();
      return null;
    }
    const existingResult = await tx.execute({
      sql: "SELECT created_at FROM email_verification_tokens WHERE user_id=?",
      args: [user.id]
    });
    const existing = existingResult.rows[0] as unknown as { created_at: string } | undefined;
    if (existing && now.getTime() - Date.parse(existing.created_at) < 60_000) {
      await tx.rollback();
      return null;
    }
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + 86400000).toISOString();
    if (existing) {
      await tx.execute({
        sql: "UPDATE email_verification_tokens SET token_hash=?,expires_at=?,created_at=? WHERE user_id=?",
        args: [hashToken(token), expiresAt, now.toISOString(), user.id]
      });
    } else {
      await tx.execute({
        sql: "INSERT INTO email_verification_tokens (user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?)",
        args: [user.id, hashToken(token), expiresAt, now.toISOString()]
      });
    }
    await tx.commit();
    return token;
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}

export async function createSession(userId: string) {
  await initializeDatabase();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400000);
  await getDatabase().execute({
    sql: "INSERT INTO sessions (id,user_id,token_hash,expires_at,created_at,last_seen_at) VALUES (?,?,?,?,?,?)",
    args: [randomUUID(), userId, hashToken(token), expires.toISOString(), now.toISOString(), now.toISOString()]
  });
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
  await initializeDatabase();
  const now = nowIso();
  const result = await getDatabase().execute({
    sql: `SELECT u.id, u.email, u.name, u.email_verified_at, s.id AS session_id
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'ACTIVE'`,
    args: [hashToken(token), now]
  });
  const row = result.rows[0] as unknown as { id: string; email: string; name: string; email_verified_at: string | null; session_id: string } | undefined;
  if (!row) return null;
  await getDatabase().execute({ sql: "UPDATE sessions SET last_seen_at = ? WHERE id = ?", args: [now, row.session_id] });
  return { id: row.id, email: row.email, name: row.name, emailVerification: Boolean(row.email_verified_at) };
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await initializeDatabase();
    await getDatabase().execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [hashToken(token)] });
  }
  cookieStore.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

export async function authenticate(emailInput: string, password: string) {
  await initializeDatabase();
  const email = emailInput.trim().toLowerCase();
  const now = new Date();
  const key = hashToken(email);
  const tx = await getDatabase().transaction("write");
  let validUser: { id: string; email: string; name: string } | undefined;
  let failure: "RATE_LIMITED" | "INVALID_CREDENTIALS" | undefined;
  try {
    const attemptResult = await tx.execute({ sql: "SELECT attempts, window_started_at, locked_until FROM login_attempts WHERE email_key = ?", args: [key] });
    const attempt = attemptResult.rows[0] as unknown as { attempts: number; window_started_at: string; locked_until: string | null } | undefined;
    if (attempt?.locked_until && attempt.locked_until > now.toISOString()) {
      failure = "RATE_LIMITED";
    } else {
      const userResult = await tx.execute({ sql: "SELECT id,email,name,password_hash,status FROM users WHERE email = ? COLLATE NOCASE", args: [email] });
      const user = userResult.rows[0] as unknown as { id: string; email: string; name: string; password_hash: string; status: string } | undefined;
      const valid = Boolean(user && user.status === "ACTIVE" && verifyPassword(password, user.password_hash));
      if (valid && user) {
        validUser = { id: user.id, email: user.email, name: user.name };
        await tx.execute({ sql: "DELETE FROM login_attempts WHERE email_key = ?", args: [key] });
      } else {
        const withinWindow = attempt && now.getTime() - Date.parse(attempt.window_started_at) < 15 * 60 * 1000;
        const attempts = withinWindow ? attempt.attempts + 1 : 1;
        const lockedUntil = attempts >= 8 ? new Date(now.getTime() + 15 * 60 * 1000).toISOString() : null;
        await tx.execute({
          sql: `INSERT INTO login_attempts (email_key,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
            ON CONFLICT(email_key) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`,
          args: [key, attempts, withinWindow ? attempt.window_started_at : now.toISOString(), lockedUntil]
        });
        failure = lockedUntil ? "RATE_LIMITED" : "INVALID_CREDENTIALS";
      }
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
  if (failure) throw new Error(failure);
  if (!validUser) throw new Error("INVALID_CREDENTIALS");
  return validUser;
}

export async function verifyEmailToken(token: string): Promise<boolean> {
  await initializeDatabase();
  const now = nowIso();
  const tx = await getDatabase().transaction("write");
  try {
    const result = await tx.execute({
      sql: "SELECT user_id FROM email_verification_tokens WHERE token_hash=? AND expires_at>?",
      args: [hashToken(token), now]
    });
    const row = result.rows[0] as unknown as { user_id: string } | undefined;
    if (!row) {
      await tx.rollback();
      return false;
    }
    await tx.execute({ sql: "UPDATE users SET email_verified_at=?,updated_at=? WHERE id=?", args: [now, now, row.user_id] });
    await tx.execute({ sql: "DELETE FROM email_verification_tokens WHERE user_id=?", args: [row.user_id] });
    await tx.commit();
    return true;
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
