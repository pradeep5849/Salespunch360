import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { verifyFirebasePhoneProof } from "@/lib/auth/firebase-phone-verification";
import { splitPhoneByCountry, validatePhoneForCountry } from "@/lib/phone/countries";

export class ChangeMobileError extends Error {
  constructor(
    public readonly code: string,
    public readonly status = 400,
  ) {
    super(code);
    this.name = "ChangeMobileError";
  }
}

const E164_PATTERN = /^\+[1-9]\d{6,14}$/;
const REPLAY_TTL_MS = 11 * 60_000;
const MAX_REPLAY_ENTRIES = 5000;
const consumedTokenDigests = new Map<string, number>();

function pruneReplayCache(nowMs: number) {
  for (const [digest, expiresAt] of consumedTokenDigests) {
    if (expiresAt <= nowMs) consumedTokenDigests.delete(digest);
  }
  while (consumedTokenDigests.size > MAX_REPLAY_ENTRIES) {
    const oldest = consumedTokenDigests.keys().next().value;
    if (!oldest) break;
    consumedTokenDigests.delete(oldest);
  }
}

function tokenDigest(idToken: string): string {
  return createHash("sha256").update(idToken).digest("hex");
}

/** Test-only helper to clear the in-memory replay cache between isolated tests. */
export function resetChangeMobileReplayCache() {
  consumedTokenDigests.clear();
}

export function validateInternationalPhone(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!E164_PATTERN.test(trimmed)) {
    throw new ChangeMobileError("INVALID_PHONE_NUMBER", 400);
  }
  const { code, local } = splitPhoneByCountry(trimmed);
  const validation = validatePhoneForCountry(code, local);
  if (!validation.valid || validation.e164 !== trimmed) {
    throw new ChangeMobileError("INVALID_PHONE_NUMBER", 400);
  }
  return trimmed;
}

export interface ChangeVerifiedPrimaryMobileInput {
  userId: string;
  companyId: string;
  newPhone: string;
  idToken: string;
}

export interface ChangeVerifiedPrimaryMobileResult {
  primaryPhone: string;
  phoneVerifiedAt: Date;
}

/**
 * Atomically changes an authenticated primary owner's registered mobile number
 * and company primary mobile number after verifying a fresh Firebase Phone Auth
 * OTP proof for the NEW mobile number only.
 *
 * Security invariants:
 * - Requires authenticated, active, tenant-scoped company owner with verified email.
 * - Verifies Firebase ID token against the exact new E.164 phone number.
 * - Rejects replayed or stale OTP proofs.
 * - Enforces global uniqueness on verified phone numbers and Firebase phone UIDs.
 * - Updates user.phone, user.phoneVerifiedAt, user.firebasePhoneUid,
 *   company.primaryPhone, and primary branch.phone in a single serializable transaction.
 * - Never modifies email, password, or login method.
 */
export async function changeVerifiedPrimaryMobile(
  input: ChangeVerifiedPrimaryMobileInput,
): Promise<ChangeVerifiedPrimaryMobileResult> {
  const newPhone = validateInternationalPhone(input.newPhone);
  const idToken = input.idToken.trim();
  if (!idToken || idToken.length > 8192) {
    throw new ChangeMobileError("INVALID_PHONE_PROOF", 400);
  }

  const nowMs = Date.now();
  pruneReplayCache(nowMs);
  const digest = tokenDigest(idToken);
  if (consumedTokenDigests.has(digest)) {
    throw new ChangeMobileError("PHONE_PROOF_REPLAYED", 409);
  }

  let proof;
  try {
    proof = await verifyFirebasePhoneProof(idToken, newPhone);
  } catch (error) {
    if (error instanceof Error && error.message === "PHONE_VERIFICATION_NOT_CONFIGURED") {
      throw new ChangeMobileError("PHONE_VERIFICATION_UNAVAILABLE", 503);
    }
    throw new ChangeMobileError("INVALID_PHONE_PROOF", 400);
  }

  const verifiedAt = new Date(Math.max(Date.now(), proof.authTime * 1000));

  try {
    const result = await db.$transaction(
      async (tx) => {
        const lockKeys = [
          `firebase-uid:${proof.firebaseUid}`,
          `verified-phone:${proof.phoneNumber}`,
          `company-primary-phone:${input.companyId}`,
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
            emailVerifiedAt: true,
            phone: true,
            phoneVerifiedAt: true,
            firebasePhoneUid: true,
          },
        });

        if (!user || !user.isActive || user.companyId !== input.companyId || user.role === "SUPER_ADMIN") {
          throw new ChangeMobileError("UNAUTHORIZED", 401);
        }

        const isCompanyOwner =
          user.salesRole === "PRIMARY_ADMIN" ||
          user.role === "COMPANY_ADMIN" ||
          user.accountRole === "ACCOUNT_ADMIN";
        if (!isCompanyOwner) {
          throw new ChangeMobileError("FORBIDDEN", 403);
        }

        if (!user.emailVerifiedAt) {
          throw new ChangeMobileError("EMAIL_VERIFICATION_REQUIRED", 403);
        }

        if (user.phone === proof.phoneNumber && user.phoneVerifiedAt) {
          throw new ChangeMobileError("SAME_PHONE_NUMBER", 400);
        }

        // Prevent replay of an older OTP proof minted before the user's previous verification.
        if (user.phoneVerifiedAt && proof.authTime * 1000 < user.phoneVerifiedAt.getTime() - 5_000) {
          throw new ChangeMobileError("PHONE_PROOF_REPLAYED", 409);
        }

        const existingUid = await tx.user.findUnique({
          where: { firebasePhoneUid: proof.firebaseUid },
          select: { id: true },
        });
        if (existingUid && existingUid.id !== user.id) {
          throw new ChangeMobileError("PHONE_IN_USE", 409);
        }

        const existingPhone = await tx.user.findFirst({
          where: { phone: proof.phoneNumber, id: { not: user.id } },
          select: { id: true },
        });
        if (existingPhone) {
          throw new ChangeMobileError("PHONE_IN_USE", 409);
        }

        await tx.user.update({
          where: { id: user.id },
          data: {
            phone: proof.phoneNumber,
            phoneVerifiedAt: verifiedAt,
            firebasePhoneUid: proof.firebaseUid,
          },
        });

        await tx.company.update({
          where: { id: input.companyId },
          data: { primaryPhone: proof.phoneNumber },
        });

        await tx.branch.updateMany({
          where: { companyId: input.companyId, isPrimary: true },
          data: { phone: proof.phoneNumber },
        });

        return {
          primaryPhone: proof.phoneNumber,
          phoneVerifiedAt: verifiedAt,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    consumedTokenDigests.set(digest, Date.now() + REPLAY_TTL_MS);
    return result;
  } catch (error) {
    if (error instanceof ChangeMobileError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ChangeMobileError("PHONE_IN_USE", 409);
    }
    throw new ChangeMobileError("PHONE_CHANGE_UNAVAILABLE", 503);
  }
}
