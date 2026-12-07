import "server-only";

import { Client, ID, Query, TablesDB } from "node-appwrite";
import { getAuthenticatedAccount } from "@/lib/appwrite/server";
import {
  validateCompanyProfile,
  type CompanyProfile
} from "@/lib/companies/profile";

const databaseId = process.env.APPWRITE_DATABASE_ID;
const companiesTableId = process.env.APPWRITE_COMPANIES_TABLE_ID;

type CompanyRow = {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  owner_user_id: string;
  name: string;
  description?: string | null;
  industry?: string | null;
};

export class CompanyStoreConfigurationError extends Error {}

function getTablesDB(): TablesDB {
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;

  if (!endpoint || !projectId || !apiKey || !databaseId || !companiesTableId) {
    throw new CompanyStoreConfigurationError(
      "Company storage is not configured. Set the server-side Appwrite database, table and API key variables."
    );
  }

  const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setKey(apiKey);

  return new TablesDB(client);
}

function toProfile(row: CompanyRow): CompanyProfile {
  return {
    id: row.$id,
    name: row.name,
    description: row.description ?? null,
    industry: row.industry ?? null,
    createdAt: row.$createdAt,
    updatedAt: row.$updatedAt
  };
}

export async function listOwnedCompanies(): Promise<CompanyProfile[]> {
  const account = await getAuthenticatedAccount();
  if (!account) throw new Error("UNAUTHENTICATED");

  const result = await getTablesDB().listRows<CompanyRow>({
    databaseId: databaseId!,
    tableId: companiesTableId!,
    queries: [
      Query.equal("owner_user_id", [account.$id]),
      Query.orderDesc("$updatedAt"),
      Query.limit(100)
    ],
    total: false
  });

  return result.rows.map(toProfile);
}

export async function createOwnedCompany(input: unknown): Promise<CompanyProfile> {
  const account = await getAuthenticatedAccount();
  if (!account) throw new Error("UNAUTHENTICATED");

  const validated = validateCompanyProfile(input);
  if (!validated.ok) throw new Error("INVALID_INPUT");

  const row = await getTablesDB().createRow<CompanyRow>({
    databaseId: databaseId!,
    tableId: companiesTableId!,
    rowId: ID.unique(),
    data: {
      ...validated.value,
      owner_user_id: account.$id
    }
  });

  return toProfile(row);
}

export async function updateOwnedCompany(
  companyId: string,
  input: unknown
): Promise<CompanyProfile> {
  const account = await getAuthenticatedAccount();
  if (!account) throw new Error("UNAUTHENTICATED");

  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(companyId)) {
    throw new Error("NOT_FOUND");
  }

  const validated = validateCompanyProfile(input);
  if (!validated.ok) throw new Error("INVALID_INPUT");

  const tablesDB = getTablesDB();
  let existing: CompanyRow;

  try {
    existing = await tablesDB.getRow<CompanyRow>({
      databaseId: databaseId!,
      tableId: companiesTableId!,
      rowId: companyId
    });
  } catch {
    throw new Error("NOT_FOUND");
  }

  // The company ID is only a selector. The verified Appwrite identity
  // must match the immutable owner_user_id stored on the row.
  if (existing.owner_user_id !== account.$id) {
    throw new Error("FORBIDDEN");
  }

  const updated = await tablesDB.updateRow<CompanyRow>({
    databaseId: databaseId!,
    tableId: companiesTableId!,
    rowId: companyId,
    data: validated.value
  });

  return toProfile(updated);
}

export function mapCompanyStoreError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHENTICATED") {
    return { status: 401, error: "Sign in to continue." };
  }
  if (message === "FORBIDDEN") {
    return { status: 403, error: "You do not have access to this company." };
  }
  if (message === "NOT_FOUND") {
    return { status: 404, error: "Company not found." };
  }
  if (message === "INVALID_INPUT") {
    return { status: 400, error: "Check the company profile fields." };
  }
  if (error instanceof CompanyStoreConfigurationError) {
    return { status: 503, error: error.message };
  }
  return { status: 500, error: "Company storage request failed." };
}
