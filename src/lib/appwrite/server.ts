import { Account, Client } from "node-appwrite";
import { cookies } from "next/headers";

const projectId = process.env.APPWRITE_PROJECT_ID;
const endpoint = process.env.APPWRITE_ENDPOINT;
const sessionCookieName = projectId ? `a_session_${projectId}` : null;

function configuredClient(): Client {
  if (!endpoint || !projectId) {
    throw new Error("Appwrite server configuration is missing.");
  }

  return new Client().setEndpoint(endpoint).setProject(projectId);
}

export async function getAuthenticatedAccount() {
  if (!sessionCookieName) return null;

  const cookieStore = await cookies();
  const sessionSecret = cookieStore.get(sessionCookieName)?.value;
  if (!sessionSecret) return null;

  try {
    return await createSessionAccountClient(sessionSecret).get();
  } catch {
    return null;
  }
}

export function createSessionAccountClient(sessionSecret: string): Account {
  return new Account(configuredClient().setSession(sessionSecret));
}

export function getSessionCookieName(): string {
  if (!sessionCookieName) {
    throw new Error("APPWRITE_PROJECT_ID is not configured.");
  }
  return sessionCookieName;
}

export function createAccountClient(): Account {
  return new Account(configuredClient());
}
