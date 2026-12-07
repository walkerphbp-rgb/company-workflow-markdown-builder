import { NextRequest, NextResponse } from "next/server";
import { mapMembershipError, revokeInvitation } from "@/lib/memberships";

export const runtime = "nodejs";

type Context = { params: Promise<{ companyId: string; invitationId: string }> };

export async function DELETE(request: NextRequest, context: Context) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({error:"Request origin rejected."},{status:403});
  try {
    const {companyId,invitationId}=await context.params;
    await revokeInvitation(companyId,invitationId);
    return NextResponse.json({ok:true});
  } catch(error) { const mapped=mapMembershipError(error); return NextResponse.json({error:mapped.error},{status:mapped.status}); }
}
