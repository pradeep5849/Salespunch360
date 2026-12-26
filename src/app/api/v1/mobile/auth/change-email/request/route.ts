import { z } from "zod";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { getCompanyOnboardingStatus, OnboardingRequiredError } from "@/lib/auth/onboarding-gate";
import { ChangeEmailError, requestPrimaryEmailChange } from "@/lib/auth/change-email";
import { mobileBranchFailure, mobileJson, mobileUnauthorized, mobileUnexpected } from "@/lib/mobile/http";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().email().max(320),
}).strict();

export async function POST(request: Request) {
  try {
    const principal = await authenticateMobileToken(request.headers.get("authorization"), new Date(), false, true);
    const status = await getCompanyOnboardingStatus(principal.companyId);
    if (!status.emailVerified) {
      throw new OnboardingRequiredError(["EMAIL_VERIFICATION"]);
    }
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return mobileJson({ error: "INVALID_EMAIL" }, 400);
    }
    const result = await requestPrimaryEmailChange({
      userId: principal.id,
      companyId: principal.companyId,
      newEmail: parsed.data.email,
    });
    return mobileJson(result);
  } catch (error) {
    if (error instanceof ChangeEmailError) return mobileJson({ error: error.code }, error.status);
    const expected = mobileUnauthorized(error) ?? mobileBranchFailure(error);
    if (expected) return expected;
    if (error instanceof SyntaxError) return mobileJson({ error: "INVALID_INPUT" }, 400);
    return mobileUnexpected("MOBILE_CHANGE_EMAIL_REQUEST", error);
  }
}
