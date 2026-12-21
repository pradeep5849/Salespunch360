import { postOwnerAssetContributionForActor } from "@/lib/account/owner-asset-contribution";
import { mobileAccountActor } from "@/lib/mobile/account-transactions";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
import { ZodError } from "zod";

function failure(error: unknown) {
  if (error instanceof ZodError) {
    return mobileJson(
      { error: "VALIDATION_ERROR", message: error.issues[0]?.message ?? "Invalid asset contribution." },
      400,
    );
  }
  if (error instanceof Error && ["INVALID_AMOUNT", "IDEMPOTENCY_KEY_REUSED"].includes(error.message)) {
    return mobileJson(
      { error: error.message, message: error.message === "IDEMPOTENCY_KEY_REUSED" ? "This request key was already used with different details." : "Enter a valid positive agreed value." },
      error.message === "IDEMPOTENCY_KEY_REUSED" ? 409 : 400,
    );
  }
  return (
    mobileUnauthorized(error) ??
    mobileAuthorizationFailure(error) ??
    mobileUnexpected("MOBILE_OWNER_ASSET_CONTRIBUTION", error)
  );
}

export async function POST(request: Request) {
  try {
    const principal = await authenticateMobileToken(request.headers.get("authorization"));
    const actor = mobileAccountActor(principal);
    const body = await request.json();
    const result = await postOwnerAssetContributionForActor(actor, body);
    return mobileJson(result, result.replayed ? 200 : 201);
  } catch (error) {
    return failure(error);
  }
}
