import { NextRequest, NextResponse } from "next/server";
import { createAccountClient, getSessionCookieName } from "@/lib/appwrite/server";

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const email = typeof body === "object" && body !== null && "email" in body
    ? String((body as { email: unknown }).email).trim()
    : "";
  const password = typeof body === "object" && body !== null && "password" in body
    ? String((body as { password: unknown }).password)
    : "";

  if (!email || !password || email.length > 254 || password.length > 256) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  try {
    const session = await createAccountClient().createEmailPasswordSession({ email, password });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(getSessionCookieName(), session.secret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(session.expire)
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Sign-in failed. Check your details and try again." }, { status: 401 });
  }
}
