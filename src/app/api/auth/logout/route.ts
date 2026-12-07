import { NextResponse } from "next/server";
import { Account } from "node-appwrite";
import { cookies } from "next/headers";
import { getAuthenticatedAccount, getSessionCookieName } from "@/lib/appwrite/server";

export async function POST() {
  const cookieStore = await cookies();
  const cookieName = getSessionCookieName();
  const account = await getAuthenticatedAccount();

  if (account) {
    const sessionSecret = cookieStore.get(cookieName)?.value;
    if (sessionSecret) {
      try {
        const client = new (await import("node-appwrite")).Client()
          .setEndpoint(process.env.APPWRITE_ENDPOINT!)
          .setProject(process.env.APPWRITE_PROJECT_ID!)
          .setSession(sessionSecret);
        await new Account(client).deleteSession({ sessionId: "current" });
      } catch {
        // Clear the local session even if the remote session has already expired.
      }
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
  return response;
}
