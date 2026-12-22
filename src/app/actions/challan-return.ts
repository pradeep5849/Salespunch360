"use server";

import { revalidatePath } from "next/cache";
import { requirePermissionForMutation } from "@/lib/auth/authorization";
import { postChallanReturnForActor } from "@/lib/account/challan-return";
import type { ProjectActor } from "@/lib/account/projects";

export async function postChallanReturnAction(raw: unknown) {
  try {
    const actor = (await requirePermissionForMutation("ACCOUNT_ACCOUNTS")) as ProjectActor;
    const result = await postChallanReturnForActor(actor, raw);
    revalidatePath("/workspace/account/transactions");
    revalidatePath("/workspace/account/inventory");
    return {
      kind: "ok" as const,
      id: result.id,
      documentNumber: result.documentNumber,
      replayed: result.replayed,
      message: result.replayed
        ? `Return ${result.documentNumber} already recorded.`
        : `Return ${result.documentNumber} recorded and stock restored.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Return could not be recorded.";
    return { kind: "error" as const, message };
  }
}
