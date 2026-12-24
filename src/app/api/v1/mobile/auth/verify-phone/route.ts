import { NextResponse } from "next/server";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { requiresFirstUsePhoneVerification } from "@/lib/auth/first-use-phone-policy";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const principal = await authenticateMobileToken(request.headers.get("authorization"), new Date(), true, true);
    const user = await db.user.findUnique({
      where: { id: principal.id },
      select: { id: true, role: true, companyId: true, phone: true, phoneVerifiedAt: true },
    });
    if (!user || user.companyId !== principal.companyId)
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    const required = requiresFirstUsePhoneVerification(user);
    return NextResponse.json({
      required,
      enabled: process.env.MOBILE_PHONE_VERIFICATION_ENABLED === "true",
      phone: required ? user.phone : null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "PHONE_STATUS_UNAVAILABLE" }, { status: 503 });
  }
}
