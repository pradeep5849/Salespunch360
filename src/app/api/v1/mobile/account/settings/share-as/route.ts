import { z } from "zod";
import { authenticateMobileToken } from "@/lib/mobile/auth";
import {
  mobileAuthorizationFailure,
  mobileJson,
  mobileUnauthorized,
  mobileUnexpected,
} from "@/lib/mobile/http";
import { updateShareAsPreferenceForActor } from "@/lib/account/settings";
import type { ProjectActor } from "@/lib/account/projects";

export async function POST(request: Request) {
  try {
    const user = await authenticateMobileToken(request.headers.get("authorization"));
    const actor: ProjectActor = {
      id: user.id,
      companyId: user.companyId,
      accountRole: user.accountRole,
      branchAccessScope: user.branchAccessScope,
      branchIds: user.branchIds,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: true,
    } as ProjectActor;
    return mobileJson(
      await updateShareAsPreferenceForActor(actor, await request.json()),
    );
  } catch (error) {
    return (
      mobileUnauthorized(error) ??
      mobileAuthorizationFailure(error) ??
      (error instanceof z.ZodError
        ? mobileJson({ error: "INVALID_INPUT" }, 400)
        : null) ??
      mobileUnexpected("MOBILE_SHARE_PREFERENCE", error)
    );
  }
}
