import { NextRequest, NextResponse } from "next/server";
import { verifyEmailToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  if (token.length < 32 || token.length > 128 || !verifyEmailToken(token)) {
    return NextResponse.json({ error: "Verification link is invalid or expired." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, message: "Email verified. You can now sign in and create a company." }, { headers: { "Cache-Control": "no-store" } });
}
