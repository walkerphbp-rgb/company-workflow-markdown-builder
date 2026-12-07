import { NextRequest, NextResponse } from "next/server";
import { createUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Account registration is disabled until an email delivery provider is configured." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter valid account details." }, { status: 400 }); }
  const record = typeof body === "object" && body !== null ? body as Record<string, unknown> : {};
  const email = typeof record.email === "string" ? record.email : "";
  const name = typeof record.name === "string" ? record.name : "";
  const password = typeof record.password === "string" ? record.password : "";
  try {
    const created = await createUser(email, name, password);
    const verificationUrl = new URL("/api/auth/verify?token=" + encodeURIComponent(created.verificationToken), request.nextUrl.origin).toString();
    return NextResponse.json({ ok: true, message: "Account created. Verify the email before creating a company.", verificationUrl }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "ACCOUNT_EXISTS") return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
    if (message === "PASSWORD_POLICY") return NextResponse.json({ error: "Use a password between 12 and 256 characters." }, { status: 400 });
    return NextResponse.json({ error: "Enter valid account details." }, { status: 400 });
  }
}
