import { expenseAttachmentResponse } from "@/lib/account/expense-attachment-response";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import { mobileExpenseDownload } from "@/lib/mobile/account-expenses";
import {
  mobileAuthorizationFailure,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
export async function GET(r: Request, c: { params: Promise<{ id: string }> }) {
  try {
    const x = await mobileExpenseDownload(
      await authenticateMobileToken(r.headers.get("authorization")),
      (await c.params).id,
    );
    return expenseAttachmentResponse(x);
  } catch (e) {
    const response =
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      mobileUnexpected("MOBILE_EXPENSE_DOWNLOAD", e);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
