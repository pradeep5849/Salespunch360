import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { ChangeEmailError, requestPrimaryEmailChange } from "@/lib/auth/change-email";
import { assertTrustedOrigin } from "@/lib/security/request";
import { readBoundedJson, RequestBodyTooLarge } from "@/lib/security/request-body";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().email().max(320),
}).strict();

export async function POST(request: Request) {
  if (!request.headers.get("origin")) {
    return NextResponse.json({ error: "ORIGIN_REQUIRED" }, { status: 403 });
  }
  try {
    await assertTrustedOrigin();
  } catch {
    return NextResponse.json({ error: "UNTRUSTED_ORIGIN" }, { status: 403 });
  }

  const principal = await getAuthenticatedUser();
  if (!principal || !principal.companyId || principal.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await readBoundedJson(request);
  } catch (error) {
    return NextResponse.json(
      { error: "INVALID_INPUT" },
      { status: error instanceof RequestBodyTooLarge ? 413 : 400 },
    );
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  }

  try {
    const result = await requestPrimaryEmailChange({
      userId: principal.id,
      companyId: principal.companyId,
      newEmail: parsed.data.email,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ChangeEmailError) {
      return NextResponse.json({ error: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "EMAIL_CHANGE_UNAVAILABLE" }, { status: 503 });
  }
}
