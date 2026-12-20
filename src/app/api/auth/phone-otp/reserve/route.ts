import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin } from "@/lib/security/request";
import { readBoundedJson, RequestBodyTooLarge } from "@/lib/security/request-body";

export const runtime = "nodejs";
const requestSchema = z.object({ phone: z.string().regex(/^\+[1-9]\d{1,14}$/) }).strict();

/**
 * Validates the Web phone verification request before invoking Firebase Phone Auth.
 * PL-021: Custom application-level SMS quotas, cooldowns, and hourly rate limits are
 * removed so Firebase Authentication independently enforces SMS quotas, rate limits,
 * resend policies, reCAPTCHA verification, and abuse prevention.
 */
export async function POST(request: Request) {
  if (process.env.PHONE_VERIFICATION_ENABLED !== "true") {
    return NextResponse.json({ error: "NOT_ENABLED" }, { status: 503 });
  }
  if (!request.headers.get("origin")) {
    return NextResponse.json({ error: "ORIGIN_REQUIRED" }, { status: 403 });
  }
  try {
    await assertTrustedOrigin();
  } catch {
    return NextResponse.json({ error: "UNTRUSTED_ORIGIN" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await readBoundedJson(request);
  } catch (error) {
    return NextResponse.json(
      { error: "INVALID_PHONE_NUMBER" },
      { status: error instanceof RequestBodyTooLarge ? 413 : 400 },
    );
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PHONE_NUMBER" }, { status: 400 });
  }
  return NextResponse.json({ allowed: true, providerManaged: true }, {
    headers: { "Cache-Control": "no-store" },
  });
}
