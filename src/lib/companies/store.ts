import "server-only";

import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { getDatabase, initializeDatabase } from "@/lib/sqlite";
import { validateCompanyProfile, type CompanyProfile } from "@/lib/companies/profile";

type CompanyRow = {
  id: string; name: string; description: string; industry: string;
  created_at: string; updated_at: string;
};

function toProfile(row: CompanyRow): CompanyProfile {
  return { id: row.id, name: row.name, description: row.description || null, industry: row.industry || null, createdAt: row.created_at, updatedAt: row.updated_at };
}

export async function listOwnedCompanies(): Promise<CompanyProfile[]> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  await initializeDatabase();
  const result = await getDatabase().execute({
    sql: `SELECT c.id,c.name,c.description,c.industry,c.created_at,c.updated_at
      FROM companies c JOIN company_memberships m ON m.company_id=c.id
      WHERE m.user_id=? AND m.status='ACTIVE' AND c.status='ACTIVE'
      ORDER BY c.updated_at DESC LIMIT 100`,
    args: [user.id]
  });
  return (result.rows as unknown as CompanyRow[]).map(toProfile);
}

export async function createOwnedCompany(input: unknown): Promise<CompanyProfile> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (!user.emailVerification) throw new Error("EMAIL_NOT_VERIFIED");
  const validated = validateCompanyProfile(input);
  if (!validated.ok) throw new Error("INVALID_INPUT");
  await initializeDatabase();
  const db = getDatabase();
  const id = randomUUID();
  const now = new Date().toISOString();
  const tx = await db.transaction("write");
  try {
    await tx.execute({ sql: "INSERT INTO companies (id,name,description,industry,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)", args: [id, validated.value.name, validated.value.description, validated.value.industry, "ACTIVE", now, now] });
    await tx.execute({ sql: "INSERT INTO company_memberships (company_id,user_id,role,status,created_at) VALUES (?,?, 'OWNER','ACTIVE',?)", args: [id, user.id, now] });
    await tx.execute({ sql: "INSERT INTO company_security_state (company_id,lifecycle_state,owner_count,updated_at) VALUES (?,'ACTIVE',1,?)", args: [id, now] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'COMPANY_CREATED','company',?,?)", args: [randomUUID(), id, user.id, id, now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
  return { id, ...validated.value, createdAt: now, updatedAt: now };
}

export async function updateOwnedCompany(companyId: string, input: unknown): Promise<CompanyProfile> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  const validated = validateCompanyProfile(input);
  if (!validated.ok) throw new Error("INVALID_INPUT");
  await initializeDatabase();
  const db = getDatabase();
  const now = new Date().toISOString();
  const tx = await db.transaction("write");
  try {
    const membershipResult = await tx.execute({
      sql: `SELECT m.role,c.status FROM company_memberships m
        JOIN companies c ON c.id=m.company_id
        WHERE m.company_id=? AND m.user_id=? AND m.status='ACTIVE'`,
      args: [companyId, user.id]
    });
    const membership = membershipResult.rows[0] as unknown as { role: string; status: string } | undefined;
    if (!membership) throw new Error("NOT_FOUND");
    if (membership.status !== "ACTIVE") throw new Error("COMPANY_UNAVAILABLE");
    if (membership.role !== "OWNER" && membership.role !== "ADMIN") throw new Error("FORBIDDEN");
    await tx.execute({ sql: "UPDATE companies SET name=?,description=?,industry=?,updated_at=? WHERE id=? AND status='ACTIVE'", args: [validated.value.name, validated.value.description, validated.value.industry, now, companyId] });
    await tx.execute({ sql: "INSERT INTO audit_logs (id,company_id,actor_user_id,action,target_type,target_id,created_at) VALUES (?,?,?,'COMPANY_UPDATED','company',?,?)", args: [randomUUID(), companyId, user.id, companyId, now] });
    await tx.commit();
  } catch (error) { await tx.rollback(); throw error; }
  const result = await db.execute({ sql: "SELECT id,name,description,industry,created_at,updated_at FROM companies WHERE id=?", args: [companyId] });
  const row = result.rows[0] as unknown as CompanyRow | undefined;
  if (!row) throw new Error("NOT_FOUND");
  return toProfile(row);
}

export function mapCompanyStoreError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHENTICATED") return { status: 401, error: "Sign in to continue." };
  if (message === "EMAIL_NOT_VERIFIED") return { status: 403, error: "Verify your email address before creating a company." };
  if (message === "FORBIDDEN") return { status: 403, error: "You do not have permission to edit this company." };
  if (message === "NOT_FOUND") return { status: 404, error: "Company not found." };
  if (message === "COMPANY_UNAVAILABLE") return { status: 409, error: "This company is not currently available." };
  if (message === "INVALID_INPUT") return { status: 400, error: "Check the company profile fields." };
  return { status: 500, error: "Company storage request failed." };
}
