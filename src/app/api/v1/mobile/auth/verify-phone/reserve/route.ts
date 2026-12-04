import { NextResponse } from "next/server";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { requiresFirstUsePhoneVerification } from "@/lib/auth/first-use-phone-policy";
import { reservePhoneOtpSend, PhoneOtpSendLimitError } from "@/lib/auth/phone-otp-send-budget";
import { consumeRateLimit, requestFingerprint } from "@/lib/security/request";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  if (process.env.FIRST_USE_PHONE_VERIFICATION_ENABLED !== "true" || process.env.MOBILE_PHONE_VERIFICATION_ENABLED !== "true")
    return NextResponse.json({ error: "NOT_ENABLED" }, { status: 503 });
  let principal;
  try { principal = await authenticateMobileToken(request.headers.get("authorization"), new Date(), true); }
  catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try {
    const user = await db.user.findUnique({ where: { id: principal.id }, select: { id: true, role: true, companyId: true, phone: true, phoneVerifiedAt: true } });
    const body = await request.json().catch(() => null);
    if (!user || user.companyId !== principal.companyId || !requiresFirstUsePhoneVerification(user) || !user.phone || body?.phone !== user.phone)
      return NextResponse.json({ error: "INVALID_PHONE_NUMBER" }, { status: 400 });
    if (!await consumeRateLimit(await requestFingerprint("mobile-first-use-otp", principal.id), 5, 3600000))
      return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    const result = await reservePhoneOtpSend(user.phone);
    return NextResponse.json({ allowed: true, remaining: result.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PhoneOtpSendLimitError)
      return NextResponse.json({ error: "SMS_LIMIT_REACHED", retryAfterSeconds: error.retryAfterSeconds }, { status: 429 });
    return NextResponse.json({ error: "OTP_UNAVAILABLE" }, { status: 503 });
  }
}
