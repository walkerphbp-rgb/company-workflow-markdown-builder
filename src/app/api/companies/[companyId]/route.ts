import { NextRequest, NextResponse } from "next/server";
import {
  mapCompanyStoreError,
  updateOwnedCompany
} from "@/lib/companies/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ companyId: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter valid company details." }, { status: 400 });
  }

  const { companyId } = await context.params;

  try {
    const company = await updateOwnedCompany(companyId, body);
    return NextResponse.json({ company });
  } catch (error) {
    const mapped = mapCompanyStoreError(error);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}
