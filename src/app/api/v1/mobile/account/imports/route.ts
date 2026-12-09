import { authenticateMobileToken } from "@/lib/mobile/auth";
import { readBoundedMultipart, RequestBodyTooLarge } from "@/lib/security/request-body";
import {
  mobileImportPreview,
  mobileUtilities,
} from "@/lib/mobile/account-administration";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
const fail = (e: unknown) =>
  mobileUnauthorized(e) ??
  mobileAuthorizationFailure(e) ??
  mobileUnexpected("MOBILE_ACCOUNT_IMPORT", e);
export async function GET(r: Request) {
  try {
    return mobileJson(
      await mobileUtilities(
        await authenticateMobileToken(r.headers.get("authorization")),
        "imports",
      ),
    );
  } catch (e) {
    return fail(e);
  }
}
export async function POST(r: Request) {
  try {
    const actor = await authenticateMobileToken(r.headers.get("authorization"));
    let d: FormData;
    try {
      d = await readBoundedMultipart(r, 11 * 1024 * 1024);
    } catch (error) {
      return mobileJson({ error: "INVALID_IMPORT_FILE" }, error instanceof RequestBodyTooLarge ? 413 : 400);
    }
    const file = d.get("file");
    if (
      !(file instanceof File) ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024
    )
      return mobileJson({ error: "INVALID_IMPORT_FILE" }, 400);
    return mobileJson(
      await mobileImportPreview(
        actor,
        String(d.get("type")),
        file,
        d.get("updateExisting") === "true",
      ),
    );
  } catch (e) {
    return fail(e);
  }
}
