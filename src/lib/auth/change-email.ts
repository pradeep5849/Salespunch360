import { createHash, randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { consumeRateLimit } from "@/lib/security/request";

export class ChangeEmailError extends Error {
  constructor(
    public readonly code: string,
    public readonly status = 400,
  ) {
    super(code);
    this.name = "ChangeEmailError";
  }
}

const CODE_TTL_MINUTES = 15;
const emailSchema = z.string().trim().email().max(320).transform((v) => v.toLowerCase());
const codeSchema = z.string().trim().regex(/^\d{6}$/);

function hashEmailChangeCode(userId: string, normalizedEmail: string, code: string): string {
  return createHash("sha256")
    .update(`change-email:${userId}:${normalizedEmail}:${code}`)
    .digest("hex");
}

export function normalizeNewEmail(raw: string): string {
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ChangeEmailError("INVALID_EMAIL", 400);
  }
  return parsed.data;
}

export interface RequestPrimaryEmailChangeInput {
  userId: string;
  companyId: string;
  newEmail: string;
}

export async function requestPrimaryEmailChange(
  input: RequestPrimaryEmailChangeInput,
): Promise<{ sent: true; destinationEmail: string; expiresInMinutes: number }> {
  const newEmail = normalizeNewEmail(input.newEmail);

  const allowed = await consumeRateLimit(`change-email-req:${input.userId}`, 5, 15 * 60_000);
  if (!allowed) {
    throw new ChangeEmailError("RATE_LIMITED", 429);
  }

  const user = await db.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      companyId: true,
      role: true,
      salesRole: true,
      accountRole: true,
      isActive: true,
      email: true,
      emailVerifiedAt: true,
    },
  });

  if (!user || !user.isActive || user.companyId !== input.companyId || user.role === "SUPER_ADMIN") {
    throw new ChangeEmailError("UNAUTHORIZED", 401);
  }

  const isCompanyOwner =
    user.salesRole === "PRIMARY_ADMIN" ||
    user.role === "COMPANY_ADMIN" ||
    user.accountRole === "ACCOUNT_ADMIN";
  if (!isCompanyOwner) {
    throw new ChangeEmailError("FORBIDDEN", 403);
  }

  if (!user.emailVerifiedAt) {
    throw new ChangeEmailError("EMAIL_VERIFICATION_REQUIRED", 403);
  }

  if (user.email.trim().toLowerCase() === newEmail) {
    throw new ChangeEmailError("SAME_EMAIL", 400);
  }

  const duplicate = await db.user.findFirst({
    where: { email: { equals: newEmail, mode: "insensitive" }, id: { not: user.id } },
    select: { id: true },
  });
  if (duplicate) {
    throw new ChangeEmailError("EMAIL_IN_USE", 409);
  }

  const code = String(randomInt(100000, 1000000));
  const tokenHash = hashEmailChangeCode(user.id, newEmail, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CODE_TTL_MINUTES * 60_000);

  try {
    await sendTransactionalEmail(
      newEmail,
      "SalesPunch360 — Verify your new email address",
      `Your SalesPunch360 email change verification code is: ${code}\n\nEnter this 6-digit code in SalesPunch360 within ${CODE_TTL_MINUTES} minutes to update your login and company contact email to ${newEmail}.\n\nIf you did not request this change, you can safely ignore this email and your current email will remain unchanged.`,
    );
  } catch {
    throw new ChangeEmailError("EMAIL_DELIVERY_UNAVAILABLE", 503);
  }

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`email-change:${user.id}`}))`;
    await tx.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    await tx.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash,
        destinationEmail: newEmail,
        expiresAt,
      },
    });
  });

  return { sent: true, destinationEmail: newEmail, expiresInMinutes: CODE_TTL_MINUTES };
}

export interface ConfirmPrimaryEmailChangeInput {
  userId: string;
  companyId: string;
  newEmail: string;
  code: string;
}

export async function confirmPrimaryEmailChange(
  input: ConfirmPrimaryEmailChangeInput,
): Promise<{ contactEmail: string; emailVerifiedAt: Date }> {
  const newEmail = normalizeNewEmail(input.newEmail);
  const parsedCode = codeSchema.safeParse(input.code);
  if (!parsedCode.success) {
    throw new ChangeEmailError("INVALID_OR_EXPIRED_CODE", 400);
  }

  const allowed = await consumeRateLimit(`change-email-confirm:${input.userId}`, 8, 15 * 60_000);
  if (!allowed) {
    throw new ChangeEmailError("RATE_LIMITED", 429);
  }

  const tokenHash = hashEmailChangeCode(input.userId, newEmail, parsedCode.data);
  const now = new Date();

  try {
    return await db.$transaction(
      async (tx) => {
        const lockKeys = [
          `change-email-user:${input.userId}`,
          `change-email-addr:${newEmail}`,
          `company-primary-email:${input.companyId}`,
        ].sort();
        for (const key of lockKeys) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
        }

        const user = await tx.user.findUnique({
          where: { id: input.userId },
          select: {
            id: true,
            companyId: true,
            role: true,
            salesRole: true,
            accountRole: true,
            isActive: true,
            email: true,
            emailVerifiedAt: true,
          },
        });

        if (!user || !user.isActive || user.companyId !== input.companyId || user.role === "SUPER_ADMIN") {
          throw new ChangeEmailError("UNAUTHORIZED", 401);
        }

        const isCompanyOwner =
          user.salesRole === "PRIMARY_ADMIN" ||
          user.role === "COMPANY_ADMIN" ||
          user.accountRole === "ACCOUNT_ADMIN";
        if (!isCompanyOwner) {
          throw new ChangeEmailError("FORBIDDEN", 403);
        }

        if (!user.emailVerifiedAt) {
          throw new ChangeEmailError("EMAIL_VERIFICATION_REQUIRED", 403);
        }

        if (user.email.trim().toLowerCase() === newEmail) {
          throw new ChangeEmailError("SAME_EMAIL", 400);
        }

        const token = await tx.emailVerificationToken.findUnique({
          where: { tokenHash },
          select: { id: true, userId: true, destinationEmail: true, expiresAt: true, usedAt: true },
        });

        if (
          !token ||
          token.userId !== user.id ||
          token.destinationEmail?.toLowerCase() !== newEmail ||
          token.usedAt !== null ||
          token.expiresAt <= now
        ) {
          throw new ChangeEmailError("INVALID_OR_EXPIRED_CODE", 400);
        }

        const duplicate = await tx.user.findFirst({
          where: { email: { equals: newEmail, mode: "insensitive" }, id: { not: user.id } },
          select: { id: true },
        });
        if (duplicate) {
          throw new ChangeEmailError("EMAIL_IN_USE", 409);
        }

        const consumed = await tx.emailVerificationToken.updateMany({
          where: { id: token.id, usedAt: null },
          data: { usedAt: now },
        });
        if (consumed.count !== 1) {
          throw new ChangeEmailError("INVALID_OR_EXPIRED_CODE", 400);
        }

        await tx.emailVerificationToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        });

        await tx.user.update({
          where: { id: user.id },
          data: {
            email: newEmail,
            emailVerifiedAt: now,
          },
        });

        await tx.company.update({
          where: { id: input.companyId },
          data: { contactEmail: newEmail },
        });

        await tx.branch.updateMany({
          where: { companyId: input.companyId, isPrimary: true },
          data: { email: newEmail },
        });

        return { contactEmail: newEmail, emailVerifiedAt: now };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof ChangeEmailError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ChangeEmailError("EMAIL_IN_USE", 409);
    }
    throw new ChangeEmailError("EMAIL_CHANGE_UNAVAILABLE", 503);
  }
}
