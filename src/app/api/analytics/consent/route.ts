import { mobileUnauthorized } from "@/lib/mobile/http";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import {
  SITE_ORIGIN,
  consentValue,
  parseConsent,
  hasPrivacySignal,
} from "@/lib/analytics/policy";

const headers = { "Cache-Control": "private, no-store" };
const schema = z
  .object({ analytics: z.boolean(), advertising: z.boolean() })
  .strict();
function failure(error: unknown) {
  const unauthorized = mobileUnauthorized(error);
  if (unauthorized) {
    unauthorized.headers.set("Cache-Control", headers["Cache-Control"]);
    return unauthorized;
  }
  return Response.json(
    { error: "CONSENT_UNAVAILABLE" },
    { status: 503, headers },
  );
}

async function identity(request: Request) {
  const authorization = request.headers.get("authorization");
  if (authorization) return (await authenticateMobileToken(authorization)).id;
  return (await getAuthenticatedUser())?.id;
}
export async function GET(request: Request) {
  try {
    const id = await identity(request);
    if (!id)
      return Response.json({ error: "UNAUTHORIZED" }, { status: 401, headers });
    const user = await db.user.findUnique({
      where: { id },
      select: { analyticsConsent: true, analyticsConsentUpdatedAt: true },
    });
    const valid =
      user?.analyticsConsentUpdatedAt &&
      Date.now() - user.analyticsConsentUpdatedAt.getTime() < 15552000000;
    return Response.json(
      {
        consent:
          valid && user.analyticsConsent
            ? parseConsent(user.analyticsConsent)
            : null,
      },
      { headers },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  if (
    !request.headers.get("authorization") &&
    request.headers.get("origin") !== SITE_ORIGIN
  )
    return Response.json({ error: "INVALID_ORIGIN" }, { status: 403, headers });
  try {
    const id = await identity(request);
    if (!id)
      return Response.json({ error: "UNAUTHORIZED" }, { status: 401, headers });
    let body: unknown;
    try {
      body = await request.json();
    } catch (error) {
      if (error instanceof SyntaxError)
        return Response.json(
          { error: "INVALID_CONSENT" },
          { status: 400, headers },
        );
      throw error;
    }
    const parsed = schema.safeParse(body);
    if (
      !parsed.success ||
      (parsed.data.analytics && hasPrivacySignal(request.headers))
    )
      return Response.json(
        { error: "INVALID_CONSENT" },
        { status: 400, headers },
      );
    const consent = consentValue(parsed.data);
    await db.user.update({
      where: { id },
      data: {
        analyticsConsent: consent,
        analyticsConsentUpdatedAt: new Date(),
      },
    });
    return Response.json({ consent: parseConsent(consent) }, { headers });
  } catch (error) {
    return failure(error);
  }
}
