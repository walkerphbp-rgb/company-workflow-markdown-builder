import { NextRequest, NextResponse } from "next/server";
import { createInvitation, mapMembershipError } from "@/lib/memberships";

export const runtime = "nodejs";

type Context = { params: Promise<{ companyId: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({error:"Request origin rejected."},{status:403});
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({error:"Enter valid invitation details."},{status:400}); }
  const record = typeof body === "object" && body !== null ? body as Record<string,unknown> : {};
  const email = typeof record.email === "string" ? record.email : "";
  const role = record.role === "ADMIN" ? "ADMIN" : record.role === "MEMBER" ? "MEMBER" : null;
  if (!role) return NextResponse.json({error:"Choose ADMIN or MEMBER."},{status:400});
  try {
    const {companyId}=await context.params;
    const invitation=await createInvitation(companyId,email,role);
    const inviteUrl = new URL("/invite#token="+encodeURIComponent(invitation.token),request.nextUrl.origin).toString();
    return NextResponse.json({invitation:{id:invitation.id,email:invitation.email,role:invitation.role,expiresAt:invitation.expiresAt,inviteUrl}},{status:201});
  } catch(error) { const mapped=mapMembershipError(error); return NextResponse.json({error:mapped.error},{status:mapped.status}); }
}
