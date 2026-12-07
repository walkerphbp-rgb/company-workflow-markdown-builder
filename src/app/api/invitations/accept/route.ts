import { NextRequest, NextResponse } from "next/server";
import { acceptInvitation, mapMembershipError } from "@/lib/memberships";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({error:"Request origin rejected."},{status:403});
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({error:"Enter the invitation token."},{status:400}); }
  const token = typeof body === "object" && body !== null && "token" in body ? String((body as {token:unknown}).token) : "";
  if (token.length < 32 || token.length > 128) return NextResponse.json({error:"Invitation token is invalid."},{status:400});
  try { return NextResponse.json({ok:true,...await acceptInvitation(token)}); }
  catch(error) { const mapped=mapMembershipError(error); return NextResponse.json({error:mapped.error},{status:mapped.status}); }
}
