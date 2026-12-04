"use server";
import { z } from "zod";
import { mutationGuard } from "@/lib/security/request";
import { sendPublicInquiry } from "@/lib/email/mailer";

const schema = z.object({
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(2).max(120).regex(/^[^\r\n]+$/),
  reason: z.string().trim().max(2000),
  confirm: z.literal("on"),
  website: z.literal(""),
});
export type DeletionState = { ok?: boolean; error?: string };
export async function requestAccountDeletion(_: DeletionState, form: FormData): Promise<DeletionState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter a valid registered email and company name, and confirm that you are the company creator." };
  try {
    await mutationGuard("public-account-deletion", 8);
    const { email, company, reason } = parsed.data;
    await sendPublicInquiry("Account deletion request", `Unverified company deletion request\nRegistered email: ${email}\nCompany: ${company}\nReason: ${reason || "Not provided"}\nVerify identity and ownership before taking any action.`, email);
    return { ok: true };
  } catch {
    return { error: "We could not send your request. Please try again shortly." };
  }
}
