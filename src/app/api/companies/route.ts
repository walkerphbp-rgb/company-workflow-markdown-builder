import { NextRequest, NextResponse } from "next/server";
import {
  createOwnedCompany,
  listOwnedCompanies,
  mapCompanyStoreError
} from "@/lib/companies/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const companies = await listOwnedCompanies();
    return NextResponse.json({ companies }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    const mapped = mapCompanyStoreError(error);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter valid company details." }, { status: 400 });
  }

  try {
    const company = await createOwnedCompany(body);
    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    const mapped = mapCompanyStoreError(error);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}
