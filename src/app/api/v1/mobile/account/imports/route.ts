import { authenticateMobileToken } from "@/lib/mobile/auth";
import { readBoundedMultipart, RequestBodyTooLarge } from "@/lib/security/request-body";
import {
  ACCOUNT_IMPORT_FILE_REQUIRED,
  ACCOUNT_IMPORT_FILE_TOO_LARGE,
  ACCOUNT_IMPORT_MAX_BYTES,
  ACCOUNT_IMPORT_MULTIPART_MAX_BYTES,
} from "@/lib/account/import-file-policy";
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
      d = await readBoundedMultipart(r, ACCOUNT_IMPORT_MULTIPART_MAX_BYTES);
    } catch (error) {
      if (error instanceof RequestBodyTooLarge)
        return mobileJson({ error: "IMPORT_FILE_TOO_LARGE", message: ACCOUNT_IMPORT_FILE_TOO_LARGE }, 413);
      return mobileJson({ error: "INVALID_IMPORT_FILE", message: ACCOUNT_IMPORT_FILE_REQUIRED }, 400);
    }
    const file = d.get("file");
    if (!(file instanceof File) || file.size === 0)
      return mobileJson({ error: "INVALID_IMPORT_FILE", message: ACCOUNT_IMPORT_FILE_REQUIRED }, 400);
    if (file.size > ACCOUNT_IMPORT_MAX_BYTES)
      return mobileJson({ error: "IMPORT_FILE_TOO_LARGE", message: ACCOUNT_IMPORT_FILE_TOO_LARGE }, 413);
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
