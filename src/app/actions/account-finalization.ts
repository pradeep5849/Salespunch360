"use server";
import { AuthorizationError, requirePermission } from "@/lib/auth/authorization";
import { ZodError } from "zod";
import {previewFinancialYearCloseForActor} from "@/lib/account/utilities";
export async function previewCloseYearAction(id:string){
  const actor=await requirePermission("ACCOUNT_PERIOD_LOCK");
  return previewFinancialYearCloseForActor({...actor,companyId:actor.companyId!},id);
}
import { redirect } from "next/navigation"; import { revalidatePath } from "next/cache"; import { archiveProject, closeFinancialYear, restoreMaster } from "@/lib/account/utilities"; import { previewAccountImport, saveImportPreview } from "@/lib/account/imports"; import { setPeriodLock } from "@/lib/accounting/service";
export async function uploadAccountImport(fd: FormData) { const file = fd.get("file"); if (!(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error("INVALID_IMPORT_FILE"); const preview = await previewAccountImport({ type: String(fd.get("type")) as never, fileName: file.name, bytes: new Uint8Array(await file.arrayBuffer()), updateExisting: fd.get("updateExisting") === "on" }); const job = await saveImportPreview(preview); redirect(`/workspace/account/utilities/import/${job.id}`); }
export async function closeYearAction(fd: FormData) {
  if (fd.get("confirmed") !== "on")
    return { saveError: "CLOSE_CONFIRMATION_REQUIRED" };

  const financialYearId = fd.get("financialYearId");
  const earlyCloseReason = fd.get("reason");
  if (typeof financialYearId !== "string" || (earlyCloseReason !== null && typeof earlyCloseReason !== "string"))
    return { saveError: "INVALID_FINANCIAL_YEAR_CLOSE" };

  try {
    await closeFinancialYear({
      financialYearId,
      earlyCloseReason: earlyCloseReason ?? undefined,
    });
  } catch (error) {
    if (error instanceof AuthorizationError)
      return { saveError: "CLOSE_NOT_AUTHORIZED" };
    if (error instanceof ZodError)
      return { saveError: "INVALID_FINANCIAL_YEAR_CLOSE" };
    if (error instanceof Error) {
      if (error.message.startsWith("FINANCIAL_YEAR_VERIFICATION_FAILED:"))
        return { saveError: "FINANCIAL_YEAR_VERIFICATION_FAILED" };
      if (error.message === "EARLY_CLOSE_REASON_REQUIRED" || error.message === "INVALID_FINANCIAL_YEAR")
        return { saveError: error.message };
    }
    throw error;
  }
  revalidatePath("/workspace/account/utilities/financial-year");
}
export async function advancePeriodLockAction(fd: FormData) { await setPeriodLock({ financialYearId: String(fd.get("financialYearId")), lockedThrough: String(fd.get("lockedThrough")), reason: String(fd.get("reason")) }); revalidatePath("/workspace/account/utilities/period-locks"); }
export async function restoreMasterAction(fd: FormData) { await restoreMaster(String(fd.get("recycleId"))); revalidatePath("/workspace/account/utilities/recycle-bin"); }

export async function archiveProjectAction(fd: FormData) {
  const id = String(fd.get("projectId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("INVALID_PROJECT_ID");
  await archiveProject(id, "Archived by account administrator");
  revalidatePath("/workspace/account/projects");
  revalidatePath("/workspace/account/utilities/recycle-bin");
  redirect("/workspace/account/projects");
}

export async function restoreMasterWithFeedback(_previous: { ok: boolean; message: string }, fd: FormData) {
  try { await restoreMasterAction(fd); return { ok: true, message: "Record restored successfully." }; }
  catch { return { ok: false, message: "Restore was not confirmed. Refresh the list: the record may already be restored, unavailable, or conflict with an existing record." }; }
}

export async function advancePeriodLockWithFeedback(_previous: { message: string; ok: boolean }, fd: FormData) {
  if (fd.get("confirmed") !== "on") return { ok: false, message: "Confirm that posting and corrections through this date will be blocked." };
  try {
    await advancePeriodLockAction(fd);
    return { ok: true, message: "Period lock advanced successfully." };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const message = code === "FINANCIAL_YEAR_CLOSED" ? "This financial year is closed and cannot be changed." : code === "PERIOD_UNLOCK_NOT_SUPPORTED" ? "A lock can only move forward. Refresh to review the current lock." : code === "INVALID_LOCK_DATE" ? "Choose a date within the open financial year." : "The lock could not be saved. Refresh the current lock before trying again.";
    return { ok: false, message };
  }
}
