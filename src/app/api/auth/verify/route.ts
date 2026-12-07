import { NextRequest, NextResponse } from "next/server";
import { verifyEmailToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Verification token is missing." }, { status: 400 }); }
  const token = typeof body === "object" && body !== null && "token" in body ? String((body as { token: unknown }).token) : "";
  if (token.length < 32 || token.length > 128 || !await verifyEmailToken(token)) {
    return NextResponse.json({ error: "Verification link is invalid or expired." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, message: "Email verified. You can now sign in and create a company." }, { headers: { "Cache-Control": "no-store" } });
}
