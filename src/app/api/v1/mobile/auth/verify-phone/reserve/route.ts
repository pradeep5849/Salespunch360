import { NextResponse } from "next/server";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { requiresFirstUsePhoneVerification } from "@/lib/auth/first-use-phone-policy";
import { db } from "@/lib/db";

/**
 * Validates the authenticated first-use mobile phone verification request before
 * invoking Firebase Phone Auth. PL-021: Custom app-level SMS quotas and hourly caps
 * are removed so Firebase independently manages SMS quotas and abuse prevention.
 */
export async function POST(request: Request) {
  if (process.env.FIRST_USE_PHONE_VERIFICATION_ENABLED !== "true" || process.env.MOBILE_PHONE_VERIFICATION_ENABLED !== "true")
    return NextResponse.json({ error: "NOT_ENABLED" }, { status: 503 });
  let principal;
  try { principal = await authenticateMobileToken(request.headers.get("authorization"), new Date(), true, true); }
  catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try {
    const user = await db.user.findUnique({ where: { id: principal.id }, select: { id: true, role: true, companyId: true, phone: true, phoneVerifiedAt: true } });
    const body = await request.json().catch(() => null);
    if (!user || user.companyId !== principal.companyId || !requiresFirstUsePhoneVerification(user) || !user.phone || body?.phone !== user.phone)
      return NextResponse.json({ error: "INVALID_PHONE_NUMBER" }, { status: 400 });
    return NextResponse.json({ allowed: true, providerManaged: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "OTP_UNAVAILABLE" }, { status: 503 });
  }
}
