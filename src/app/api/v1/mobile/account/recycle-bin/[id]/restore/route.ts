import { authenticateMobileToken } from "@/lib/mobile/auth";
import { mobileRecycleRestore } from "@/lib/mobile/account-administration";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
export async function POST(
  r: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    return mobileJson(
      await mobileRecycleRestore(
        await authenticateMobileToken(r.headers.get("authorization")),
        (await params).id,
      ),
    );
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "RECYCLE_RECORD_NOT_FOUND") {
        return mobileJson({
          error: e.message,
          message: "This record is no longer available or was already restored. Search again to refresh the list.",
        }, 404);
      }
      if (e.message === "RESTORE_BUSINESS_KEY_CONFLICT" || e.message === "RESTORE_DEPENDENCY_MISSING") {
        return mobileJson({
          error: e.message,
          message: e.message === "RESTORE_BUSINESS_KEY_CONFLICT"
            ? "An active record already uses the same identifier. Resolve the conflict before restoring."
            : "A record needed for this restore is missing. Refresh the list before trying again.",
        }, 409);
      }
    }
    return (
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      mobileUnexpected("MOBILE_ACCOUNT_RECYCLE_RESTORE", e)
    );
  }
}
