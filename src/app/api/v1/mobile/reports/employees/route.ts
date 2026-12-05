import { authenticateMobileSalesToken } from "@/lib/mobile/auth";
import { mobileReportActor } from "@/lib/mobile/report-actor";
import { canUsePermission } from "@/lib/auth/permissions";
import { AuthorizationError } from "@/lib/auth/authorization";
import { reportFilterOptions } from "@/lib/reports/options";
import {
  mobileAuthorizationFailure,
  mobileUnauthorized,
  mobileJson,
  mobileUnexpected,
} from "@/lib/mobile/http";
export async function GET(request: Request) {
  try {
    const user = await authenticateMobileSalesToken(
      request.headers.get("authorization"),
    );
    const type = new URL(request.url).searchParams.get("type") ?? "attendance";
    if (
      !canUsePermission(
        {
          ...user,
          isActive: true,
          salesAccessActive: true,
          accountAccessActive: user.authorizedWorkspaces.includes("ACCOUNT"),
        },
        user.productEdition,
        type === "attendance" ? "SALES_ATTENDANCE" : "SALES_REPORTS",
      )
    )
      throw new AuthorizationError();
    return mobileJson(await reportFilterOptions(mobileReportActor(user), type));
  } catch (error) {
    return (
      mobileUnauthorized(error) ??
      mobileAuthorizationFailure(error) ??
      (error instanceof Error && error.message === "INVALID_REPORT"
        ? mobileJson({ error: "INVALID_REPORT" }, 400)
        : mobileUnexpected("REPORT_EMPLOYEES", error))
    );
  }
}
