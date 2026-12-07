import { NextRequest, NextResponse } from "next/server";
import { changeMemberRole, mapMembershipError, removeMember } from "@/lib/memberships";

export const runtime = "nodejs";
type Context = { params: Promise<{ companyId: string; userId: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({error:"Request origin rejected."},{status:403});
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({error:"Enter a valid role."},{status:400}); }
  const role = typeof body === "object" && body !== null && "role" in body ? (body as {role:unknown}).role : null;
  if (role !== "OWNER" && role !== "ADMIN" && role !== "MEMBER") return NextResponse.json({error:"Choose OWNER, ADMIN or MEMBER."},{status:400});
  try {
    const {companyId,userId}=await context.params;
    await changeMemberRole(companyId,userId,role);
    return NextResponse.json({ok:true});
  } catch(error) { const mapped=mapMembershipError(error); return NextResponse.json({error:mapped.error},{status:mapped.status}); }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({error:"Request origin rejected."},{status:403});
  try {
    const {companyId,userId}=await context.params;
    await removeMember(companyId,userId);
    return NextResponse.json({ok:true});
  } catch(error) { const mapped=mapMembershipError(error); return NextResponse.json({error:mapped.error},{status:mapped.status}); }
}
