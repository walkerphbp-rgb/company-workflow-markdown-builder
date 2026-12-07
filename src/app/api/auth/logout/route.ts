import { NextRequest, NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }
  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
}
