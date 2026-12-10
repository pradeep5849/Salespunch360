import { authenticateMobileToken } from "@/lib/mobile/auth";
import { readBoundedMultipart, RequestBodyTooLarge } from "@/lib/security/request-body";
import { mobileExpenseUpload } from "@/lib/mobile/account-expenses";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
export async function POST(r: Request, c: { params: Promise<{ id: string }> }) {
  try {
    const actor = await authenticateMobileToken(r.headers.get("authorization"));
    const f = (await readBoundedMultipart(r, 11 * 1024 * 1024)).get("file");
    if (!(f instanceof File))
      return mobileJson({ error: "INVALID_INPUT" }, 400);
    return mobileJson(
      await mobileExpenseUpload(
        actor,
        (await c.params).id,
        f,
      ),
      201,
    );
  } catch (e) {
    if (e instanceof RequestBodyTooLarge)
      return mobileJson({ error: "INVALID_INPUT" }, 413);
    return (
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      mobileUnexpected("MOBILE_EXPENSE_ATTACHMENT", e)
    );
  }
}
