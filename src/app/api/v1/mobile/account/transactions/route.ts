import { z } from "zod";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import {
  mobileCreateSales,
  mobileSalesPage,
} from "@/lib/mobile/account-transactions";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
import { commercialActionFailure } from "@/lib/account/commercial-action-errors";
const CONFLICT_CODES = new Set([
  "IDEMPOTENCY_KEY_REUSED",
  "SALE_ALREADY_REVISED",
  "SALE_RETURN_LINE_HISTORY_REQUIRED",
  "SALE_RETURN_HISTORY_INCONSISTENT",
  "SALE_STOCK_SOURCE_HISTORY_REQUIRED",
  "SALE_STOCK_COST_HISTORY_INCONSISTENT",
  "RETURN_REVISION_STOCK_CONFIGURATION_CHANGED",
  "SALE_HAS_PENDING_CHEQUE",
  "SALE_HAS_PAYMENTS_OR_ADJUSTMENTS",
  "SALE_NOT_EDITABLE",
  "SALE_REPLACEMENT_ALREADY_POSTED",
]);
const failure = (e: unknown) => {
  if (e instanceof z.ZodError || (e instanceof Error && e.message === "INVALID_INPUT")) {
    return mobileJson({ error: "INVALID_INPUT" }, 400);
  }
  const message = e instanceof Error ? e.message : "";
  if (message === "SUBSCRIPTION_REQUIRED") return mobileJson({ error: message }, 403);
  if (message === "RATE_LIMITED") return mobileJson({ error: message }, 429);
  const result = commercialActionFailure(e);
  if (CONFLICT_CODES.has(message)) return mobileJson({ error: result.errorCode, message: result.message }, 409);
  if (result.errorCode !== "SAVE_FAILED") return mobileJson({ error: result.errorCode, message: result.message }, 400);
  return null;
};
export async function GET(r: Request) {
  try {
    const u = new URL(r.url);
    const page = await mobileSalesPage(
      await authenticateMobileToken(r.headers.get("authorization")),
      u.searchParams.get("type"),
      u.searchParams.get("q"),
      u.searchParams.get("cursor"),
      u.searchParams.get("branchId"),
    );
    return mobileJson(u.searchParams.get("page") === "1" ? page : page.rows);
  } catch (e) {
    return (
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      failure(e) ??
      mobileUnexpected("MOBILE_ACCOUNT_SALES_LIST", e)
    );
  }
}
export async function POST(r: Request) {
  try {
    return mobileJson(
      await mobileCreateSales(
        await authenticateMobileToken(r.headers.get("authorization")),
        await r.json(),
      ),
      201,
    );
  } catch (e) {
    return (
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      failure(e) ??
      mobileUnexpected("MOBILE_ACCOUNT_SALES_CREATE", e)
    );
  }
}
