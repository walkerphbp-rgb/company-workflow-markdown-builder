import { NextRequest, NextResponse } from "next/server";
import { authenticate, createSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }
  const email = typeof body === "object" && body !== null && "email" in body ? String((body as { email: unknown }).email) : "";
  const password = typeof body === "object" && body !== null && "password" in body ? String((body as { password: unknown }).password) : "";
  if (!email || !password || email.length > 254 || password.length > 256) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }
  try {
    const user = await authenticate(email, password);
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error instanceof Error && error.message === "RATE_LIMITED" ? 429 : 401;
    return NextResponse.json({ error: status === 429 ? "Too many attempts. Try again in 15 minutes." : "Sign-in failed. Check your details and try again." }, { status });
  }
}
