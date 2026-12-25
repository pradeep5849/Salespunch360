import { z } from "zod";
import { db } from "@/lib/db";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { getCompanyOnboardingStatus, OnboardingRequiredError } from "@/lib/auth/onboarding-gate";
import { ChangeMobileError, changeVerifiedPrimaryMobile } from "@/lib/auth/change-mobile";
import { mobileBranchFailure, mobileJson, mobileUnauthorized, mobileUnexpected } from "@/lib/mobile/http";

export const runtime = "nodejs";

const schema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/),
  idToken: z.string().min(1).max(8192),
}).strict();

async function authenticatedOwner(request: Request) {
  const principal = await authenticateMobileToken(request.headers.get("authorization"), new Date(), false, true);
  const status = await getCompanyOnboardingStatus(principal.companyId);
  if (!status.emailVerified) {
    throw new OnboardingRequiredError(["EMAIL_VERIFICATION"]);
  }
  return principal;
}

function handleFailure(error: unknown) {
  if (error instanceof ChangeMobileError) {
    return mobileJson({ error: error.code }, error.status);
  }
  const expected = mobileUnauthorized(error) ?? mobileBranchFailure(error);
  if (expected) return expected;
  if (error instanceof SyntaxError) {
    return mobileJson({ error: "INVALID_INPUT" }, 400);
  }
  return mobileUnexpected("MOBILE_CHANGE_MOBILE", error);
}

export async function GET(request: Request) {
  try {
    const principal = await authenticatedOwner(request);
    const user = await db.user.findUnique({
      where: { id: principal.id },
      select: { phone: true, phoneVerifiedAt: true, companyId: true },
    });
    if (!user || user.companyId !== principal.companyId) {
      return mobileJson({ error: "UNAUTHORIZED" }, 401);
    }
    return mobileJson({
      primaryPhone: user.phone ?? null,
      primaryPhoneVerified: Boolean(user.phone && user.phoneVerifiedAt),
    });
  } catch (error) {
    return handleFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = await authenticatedOwner(request);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson({ error: "INVALID_INPUT" }, 400);
    }
    const result = await changeVerifiedPrimaryMobile({
      userId: principal.id,
      companyId: principal.companyId,
      newPhone: parsed.data.phone,
      idToken: parsed.data.idToken,
    });
    return mobileJson({
      verified: true,
      primaryPhone: result.primaryPhone,
      phoneVerifiedAt: result.phoneVerifiedAt.toISOString(),
    });
  } catch (error) {
    return handleFailure(error);
  }
}
