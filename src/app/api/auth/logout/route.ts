import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createSessionAccountClient,
  getAuthenticatedAccount,
  getSessionCookieName
} from "@/lib/appwrite/server";

export async function POST() {
  const cookieStore = await cookies();
  const cookieName = getSessionCookieName();
  const account = await getAuthenticatedAccount();

  if (account) {
    const sessionSecret = cookieStore.get(cookieName)?.value;
    if (sessionSecret) {
      try {
        await createSessionAccountClient(sessionSecret).deleteSession({ sessionId: "current" });
      } catch {
        // Clear the local cookie even if the remote session has already expired.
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
