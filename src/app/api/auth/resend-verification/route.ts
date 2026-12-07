import { NextRequest, NextResponse } from "next/server";
import { createEmailVerificationToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return NextResponse.json({ error: "Email verification is not configured." }, { status: 503 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Enter your account email address." }, { status: 400 });
  }
  const email = typeof body === "object" && body !== null && "email" in body
    ? String((body as { email: unknown }).email).trim()
    : "";
  if (!email || email.length > 254) {
    return NextResponse.json({ error: "Enter your account email address." }, { status: 400 });
  }
  try {
    const token = await createEmailVerificationToken(email);
    if (token) {
      try { await sendVerificationEmail(email, token, request.nextUrl.origin); }
      catch { return NextResponse.json({ error: "The verification email could not be sent. Try again later." }, { status: 503 }); }
    }
    return NextResponse.json({
      ok: true,
      message: "If an unverified account exists for that address, a verification email will be sent. If you just registered, wait one minute before requesting another."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "The verification request could not be completed." }, { status: 500 });
  }
}
