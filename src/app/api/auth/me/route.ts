import { NextResponse } from "next/server";
import { getAuthenticatedAccount } from "@/lib/appwrite/server";

export async function GET() {
  const account = await getAuthenticatedAccount();

  if (!account) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: account.$id,
      name: account.name,
      email: account.email,
      emailVerification: account.emailVerification
    }
  });
}
