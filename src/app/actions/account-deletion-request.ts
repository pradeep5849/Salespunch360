"use server";
import { z } from "zod";
import { mutationGuard } from "@/lib/security/request";
import { sendPublicInquiry, sendTransactionalEmail } from "@/lib/email/mailer";

const schema = z.object({
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(2).max(120).regex(/^[^\r\n]+$/),
  reason: z.string().trim().max(2000),
  confirm: z.literal("on"),
  website: z.literal(""),
});
export type DeletionState = { ok?: boolean; error?: string; copyFailed?: boolean };
export async function requestAccountDeletion(_: DeletionState, form: FormData): Promise<DeletionState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter a valid registered email and company name, and confirm that you are the company creator." };
  try {
    await mutationGuard("public-account-deletion", 8);
    const { email, company, reason } = parsed.data;
    await sendPublicInquiry("Account deletion request", `Unverified company deletion request\nRegistered email: ${email}\nCompany: ${company}\nReason: ${reason || "Not provided"}\nVerify identity and ownership before taking any action.`, email);
    try {
      await sendTransactionalEmail(email, "SalesPunch360 account deletion request received", "We received a request using this email address. Our team will verify identity and company ownership before taking any action. No account or data has been deleted. If you did not submit this request, please contact SalesPunch360 at https://www.salespunch360.com/contact.");
    } catch {
      return { ok: true, copyFailed: true };
    }
    return { ok: true };
  } catch {
    return { error: "We could not send your request. Please try again shortly." };
  }
}
