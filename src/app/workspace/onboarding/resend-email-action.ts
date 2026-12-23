"use server";

import { revalidatePath } from "next/cache";
import { requireTenantUserForMutation } from "@/lib/auth/authorization";
import { issueEmailVerification } from "@/lib/auth/email-verification";
import { db } from "@/lib/db";
import { consumeRateLimit } from "@/lib/security/request";

export async function resendVerificationEmailAction(): Promise<void> {
  const user = await requireTenantUserForMutation();
  const record = await db.user.findUnique({
    where: { id: user.id },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!record || record.emailVerifiedAt) {
    revalidatePath("/workspace/onboarding");
    return;
  }
  const allowed = await consumeRateLimit(
    `email-verification:${user.id}`,
    3,
    60 * 60_000,
  );
  if (!allowed) {
    revalidatePath("/workspace/onboarding");
    return;
  }
  await issueEmailVerification(user.id, record.email);
  revalidatePath("/workspace/onboarding");
}
