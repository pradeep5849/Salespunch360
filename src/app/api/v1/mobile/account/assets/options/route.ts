import { authenticateMobileToken } from "@/lib/mobile/auth";
import { mobileAssetOptions } from "@/lib/mobile/account-accounting";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
export async function GET(r: Request) {
  try {
    return mobileJson(
      await mobileAssetOptions(
        await authenticateMobileToken(r.headers.get("authorization")),
        new URL(r.url).searchParams.get("offset") ?? undefined,
      ),
    );
  } catch (e) {
    return (
      mobileUnauthorized(e) ??
      mobileAuthorizationFailure(e) ??
      mobileUnexpected("MOBILE_ASSET_OPTIONS", e)
    );
  }
}
