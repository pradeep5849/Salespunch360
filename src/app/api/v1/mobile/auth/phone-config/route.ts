import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    registrationRequired: process.env.PHONE_VERIFICATION_ENABLED === "true",
    nativeOtpEnabled: process.env.MOBILE_PHONE_VERIFICATION_ENABLED === "true",
  }, { headers: { "Cache-Control": "no-store" } });
}
