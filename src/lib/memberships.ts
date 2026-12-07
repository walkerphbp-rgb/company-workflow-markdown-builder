import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { getDatabase, initializeDatabase } from "@/lib/sqlite";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const nowIso = () => new Date().toISOString();

export async function createInvitation(companyId: string, emailInput: string, role: "ADMIN" | "MEMBER") {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (!user.emailVerification) throw new Error("EMAIL_NOT_VERIFIED");
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("INVALID_INPUT");
  await initializeDatabase();
  const db = getDatabase();
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();
  const now = nowIso();
  const expires = new Date(Date.now() + 7 * 86400000).toISOString();
  const tx = await db.transaction("write");
  try {
    const memberResult = await tx.execute({
      sql: "SELECT m.role FROM company_memberships m JOIN companies c ON c.id=m.company_id WHERE m.company_id=? AND m.user_id=? AND m.status='ACTIVE' AND c.status='ACTIVE'",
      args: [companyId, user.id]
    });
    const member = memberResult.rows[0] as unknown as { role: string } | undefined;
    if (!member) throw new Error("NOT_FOUND");
    if (member.role === "MEMBER" || (member.role === "ADMIN" && role !== "MEMBER")) throw new Error("FORBIDDEN");
    await tx.execute({ sql: "INSERT INTO invitations (id,company_id,email,role,token_hash,created_by,expires_at,created_at) VALUES (?,?,?,?,?,?,?,?)", args: [id, companyId, email, role, hash(token), user.id, expires, now] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'INVITATION_CREATED','invitation',?,?)", args: [randomUUID(), companyId, user.id, id, now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
  return { id, email, role, expiresAt: expires, token };
}

export async function acceptInvitation(token: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (!user.emailVerification) throw new Error("EMAIL_NOT_VERIFIED");
  await initializeDatabase();
  const db = getDatabase();
  const now = nowIso();
  const tx = await db.transaction("write");
  try {
    const result = await tx.execute({
      sql: `SELECT i.id,i.company_id,i.email,i.role,c.status AS company_status
        FROM invitations i JOIN companies c ON c.id=i.company_id
        WHERE i.token_hash=? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>?`,
      args: [hash(token), now]
    });
    const invitation = result.rows[0] as unknown as { id: string; company_id: string; email: string; role: "ADMIN" | "MEMBER"; company_status: string } | undefined;
    if (!invitation || invitation.company_status !== "ACTIVE") throw new Error("INVITATION_INVALID");
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) throw new Error("INVITATION_EMAIL_MISMATCH");
    await tx.execute({ sql: "INSERT INTO company_memberships (company_id,user_id,role,status,created_at) VALUES (?,?,?,'ACTIVE',?)", args: [invitation.company_id, user.id, invitation.role, now] });
    await tx.execute({ sql: "UPDATE invitations SET accepted_at=? WHERE id=?", args: [now, invitation.id] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'INVITATION_ACCEPTED','invitation',?,?)", args: [randomUUID(), invitation.company_id, user.id, invitation.id, now] });
    await tx.commit();
    return { companyId: invitation.company_id, role: invitation.role };
  } catch (error) { await tx.rollback(); throw error; }
}

export async function revokeInvitation(companyId: string, invitationId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  await initializeDatabase();
  const db = getDatabase();
  const tx = await db.transaction("write");
  try {
    const memberResult = await tx.execute({ sql: "SELECT role FROM company_memberships WHERE company_id=? AND user_id=? AND status='ACTIVE'", args: [companyId, user.id] });
    const member = memberResult.rows[0] as unknown as { role: string } | undefined;
    if (!member) throw new Error("NOT_FOUND");
    const inviteResult = await tx.execute({ sql: "SELECT role FROM invitations WHERE id=? AND company_id=? AND accepted_at IS NULL AND revoked_at IS NULL", args: [invitationId, companyId] });
    const invite = inviteResult.rows[0] as unknown as { role: string } | undefined;
    if (!invite) throw new Error("NOT_FOUND");
    if (member.role !== "OWNER" && !(member.role === "ADMIN" && invite.role === "MEMBER")) throw new Error("FORBIDDEN");
    const now = nowIso();
    await tx.execute({ sql: "UPDATE invitations SET revoked_at=? WHERE id=?", args: [now, invitationId] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'INVITATION_REVOKED','invitation',?,?)", args: [randomUUID(), companyId, user.id, invitationId, now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
}

export function mapMembershipError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const known: Record<string, { status: number; error: string }> = {
    UNAUTHENTICATED: { status: 401, error: "Sign in to continue." },
    EMAIL_NOT_VERIFIED: { status: 403, error: "Verify your email before using invitations." },
    INVALID_INPUT: { status: 400, error: "Enter a valid email and invitation role." },
    FORBIDDEN: { status: 403, error: "Your role does not permit this action." },
    NOT_FOUND: { status: 404, error: "Company or invitation not found." },
    INVITATION_INVALID: { status: 400, error: "Invitation is invalid, expired, revoked or unavailable." },
    INVITATION_EMAIL_MISMATCH: { status: 403, error: "Sign in with the email address that received this invitation." },
    LAST_OWNER: { status: 409, error: "A company must retain at least one active Owner." }
  };
  return known[message] || { status: 500, error: "Membership operation failed." };
}

export async function changeMemberRole(companyId: string, targetUserId: string, nextRole: "OWNER" | "ADMIN" | "MEMBER") {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("UNAUTHENTICATED");
  await initializeDatabase();
  const db = getDatabase();
  const tx = await db.transaction("write");
  try {
    const actorResult = await tx.execute({ sql: "SELECT role FROM company_memberships WHERE company_id=? AND user_id=? AND status='ACTIVE'", args: [companyId, actor.id] });
    const actorRow = actorResult.rows[0] as unknown as { role: string } | undefined;
    const targetResult = await tx.execute({ sql: "SELECT role FROM company_memberships WHERE company_id=? AND user_id=? AND status='ACTIVE'", args: [companyId, targetUserId] });
    const target = targetResult.rows[0] as unknown as { role: string } | undefined;
    if (!actorRow || !target) throw new Error("NOT_FOUND");
    if (actorRow.role !== "OWNER") throw new Error("FORBIDDEN");
    if (target.role === "OWNER" && nextRole !== "OWNER") {
      const countResult = await tx.execute({ sql: "SELECT COUNT(*) AS count FROM company_memberships WHERE company_id=? AND role='OWNER' AND status='ACTIVE'", args: [companyId] });
      const count = Number(countResult.rows[0]?.count ?? 0);
      if (count <= 1) throw new Error("LAST_OWNER");
    }
    const now = nowIso();
    await tx.execute({ sql: "UPDATE company_memberships SET role=? WHERE company_id=? AND user_id=?", args: [nextRole, companyId, targetUserId] });
    const ownerCountResult = await tx.execute({ sql: "SELECT COUNT(*) AS count FROM company_memberships WHERE company_id=? AND role='OWNER' AND status='ACTIVE'", args: [companyId] });
    const ownerCount = Number(ownerCountResult.rows[0]?.count ?? 0);
    await tx.execute({ sql: "UPDATE company_security_state SET owner_count=?,updated_at=? WHERE company_id=?", args: [ownerCount, now, companyId] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,details_json,created_at) VALUES (?,?,?,'MEMBER_ROLE_CHANGED','user',?,?,?)", args: [randomUUID(), companyId, actor.id, targetUserId, JSON.stringify({ from: target.role, to: nextRole }), now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
}

export async function removeMember(companyId: string, targetUserId: string) {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("UNAUTHENTICATED");
  await initializeDatabase();
  const db = getDatabase();
  const tx = await db.transaction("write");
  try {
    const actorResult = await tx.execute({ sql: "SELECT role FROM company_memberships WHERE company_id=? AND user_id=? AND status='ACTIVE'", args: [companyId, actor.id] });
    const actorRow = actorResult.rows[0] as unknown as { role: string } | undefined;
    const targetResult = await tx.execute({ sql: "SELECT role FROM company_memberships WHERE company_id=? AND user_id=? AND status='ACTIVE'", args: [companyId, targetUserId] });
    const target = targetResult.rows[0] as unknown as { role: string } | undefined;
    if (!actorRow || !target) throw new Error("NOT_FOUND");
    if (actorRow.role !== "OWNER" && !(actorRow.role === "ADMIN" && target.role === "MEMBER")) throw new Error("FORBIDDEN");
    if (target.role === "OWNER") {
      const countResult = await tx.execute({ sql: "SELECT COUNT(*) AS count FROM company_memberships WHERE company_id=? AND role='OWNER' AND status='ACTIVE'", args: [companyId] });
      if (Number(countResult.rows[0]?.count ?? 0) <= 1) throw new Error("LAST_OWNER");
    }
    const now = nowIso();
    await tx.execute({ sql: "UPDATE company_memberships SET status='SUSPENDED' WHERE company_id=? AND user_id=?", args: [companyId, targetUserId] });
    const ownerCountResult = await tx.execute({ sql: "SELECT COUNT(*) AS count FROM company_memberships WHERE company_id=? AND role='OWNER' AND status='ACTIVE'", args: [companyId] });
    const ownerCount = Number(ownerCountResult.rows[0]?.count ?? 0);
    await tx.execute({ sql: "UPDATE company_security_state SET owner_count=?,updated_at=? WHERE company_id=?", args: [ownerCount, now, companyId] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'MEMBER_REMOVED','user',?,?)", args: [randomUUID(), companyId, actor.id, targetUserId, now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
}
