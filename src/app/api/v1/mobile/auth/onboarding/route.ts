import { db } from "@/lib/db";
import { issueEmailVerification } from "@/lib/auth/email-verification";
import { getCompanyOnboardingStatus } from "@/lib/auth/onboarding-gate";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { mobileJson, mobileUnauthorized, mobileUnexpected } from "@/lib/mobile/http";
import { consumeRateLimit } from "@/lib/security/request";

export async function GET(request: Request) {
  try {
    const user = await authenticateMobileToken(request.headers.get("authorization"), new Date(), false, true);
    const status = await getCompanyOnboardingStatus(user.companyId);
    return mobileJson(status);
  } catch (error) {
    return (
      mobileUnauthorized(error) ??
      mobileUnexpected("MOBILE_ONBOARDING_STATUS", error)
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await authenticateMobileToken(request.headers.get("authorization"), new Date(), false, true);
    const record = await db.user.findUnique({
      where: { id: user.id },
      select: { email: true, emailVerifiedAt: true },
    });
    if (!record) return mobileJson({ error: "UNAUTHORIZED" }, 401);
    if (record.emailVerifiedAt) {
      const status = await getCompanyOnboardingStatus(user.companyId);
      return mobileJson({ ...status, sent: false });
    }
    const allowed = await consumeRateLimit(
      `email-verification:${user.id}`,
      3,
      60 * 60_000,
    );
    if (!allowed) {
      return mobileJson(
        { sent: false, message: "Verification email limit reached. Please try again later." },
        429,
      );
    }
    await issueEmailVerification(user.id, record.email);
    const status = await getCompanyOnboardingStatus(user.companyId);
    return mobileJson({ ...status, sent: true });
  } catch (error) {
    return (
      mobileUnauthorized(error) ??
      mobileUnexpected("MOBILE_ONBOARDING_RESEND", error)
    );
  }
}
