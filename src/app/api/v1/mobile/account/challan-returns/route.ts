import {
  getChallanReturnOptionsForActor,
  postChallanReturnForActor,
} from "@/lib/account/challan-return";
import { mobileAccountActor } from "@/lib/mobile/account-transactions";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
import { ZodError } from "zod";

const CONFLICT_CODES = new Set([
  "IDEMPOTENCY_KEY_REUSED",
  "EXCEEDS_RETURNABLE_QUANTITY",
  "USE_CREDIT_NOTE",
]);

const BAD_REQUEST_CODES = new Set([
  "CHALLAN_NOT_FOUND",
  "INVALID_WAREHOUSE",
  "INVALID_RETURN_LINE",
  "INVALID_RETURN_QUANTITY",
  "DUPLICATE_RETURN_LINE",
]);

function failure(error: unknown) {
  if (error instanceof ZodError) {
    return mobileJson(
      { error: "VALIDATION_ERROR", message: error.issues[0]?.message ?? "Invalid challan return." },
      400,
    );
  }
  if (error instanceof Error && CONFLICT_CODES.has(error.message)) {
    const message =
      error.message === "USE_CREDIT_NOTE"
        ? "This quantity has already been invoiced. Use a Credit Note instead."
        : error.message === "EXCEEDS_RETURNABLE_QUANTITY"
          ? "Return quantity exceeds remaining unbilled quantity on this challan."
          : "This request key was already used with different details.";
    return mobileJson({ error: error.message, message }, 409);
  }
  if (error instanceof Error && BAD_REQUEST_CODES.has(error.message)) {
    return mobileJson({ error: error.message, message: error.message.replaceAll("_", " ") }, 400);
  }
  return (
    mobileUnauthorized(error) ??
    mobileAuthorizationFailure(error) ??
    mobileUnexpected("MOBILE_CHALLAN_RETURN", error)
  );
}

export async function GET(request: Request) {
  try {
    const principal = await authenticateMobileToken(request.headers.get("authorization"));
    const actor = mobileAccountActor(principal);
    const sourceDocumentId = new URL(request.url).searchParams.get("sourceDocumentId") ?? "";
    return mobileJson(await getChallanReturnOptionsForActor(actor, sourceDocumentId));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = await authenticateMobileToken(request.headers.get("authorization"));
    const actor = mobileAccountActor(principal);
    const result = await postChallanReturnForActor(actor, await request.json());
    return mobileJson(result, result.replayed ? 200 : 201);
  } catch (error) {
    return failure(error);
  }
}
