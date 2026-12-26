import {storeReplacementCompanyLogo} from "@/lib/company/logo-replacement";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { companyOperationsSchema } from "@/lib/attendance/validation";
import { customerGeofenceSchema, geofenceSettingsSchema, officeGeofenceSchema, officeLocationSchema } from "@/lib/geofence/validation";
import { reconcileEmployeeTravelHistory } from "@/lib/travel/daily-snapshot";
import { effectiveEntitlement } from "@/lib/billing/entitlement";
import { currentPrices } from "@/lib/billing/service";
import { cashfreeAvailable, cashfreeConfig } from "@/lib/billing/cashfree-config";
import { processCompanyLogo } from "@/lib/company/logo";
import { profileComplete } from "@/lib/company/profile";
import { lockBillingCompany } from "@/lib/billing/company-lock";
import { mobileCan, type MobileAppPrincipal, type MobilePrincipal } from "./auth";

export class MobileCompanyError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

function admin(principal: MobileAppPrincipal | MobilePrincipal) {
  const role = "role" in principal ? principal.role : null;
  const accountRole = "accountRole" in principal ? principal.accountRole : null;
  const isAccountAdmin = role === "COMPANY_ADMIN" || accountRole === "ACCOUNT_ADMIN";
  if (!isAccountAdmin && !mobileCan(principal, "SALES_SETTINGS")) {
    throw new MobileCompanyError("FORBIDDEN", 403);
  }
  return principal.companyId;
}

const optionalText = (max: number) => z.preprocess(
  value => typeof value === "string" && value.trim() === "" ? null : value,
  z.string().trim().max(max).nullable().optional(),
);
const companyProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(2).max(200),
  addressLine2: optionalText(200),
  locality: optionalText(120),
  city: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(120),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(120),
  primaryContactName: z.string().trim().min(2).max(120),
  primaryPhone: z.string().trim().max(30).optional().transform(value => value || undefined),
  contactEmail: z.string().trim().email().max(320).transform(value => value.toLowerCase()).optional(),
  alternatePhone: optionalText(30),
  website: z.preprocess(value=>typeof value==="string"&&value.trim()===""?null:value,z.string().trim().url().max(300).nullable().optional()),
  gstin: z.preprocess(value=>typeof value==="string"&&value.trim()===""?null:value,z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).nullable().optional()),
  pan: z.preprocess(value=>typeof value==="string"&&value.trim()===""?null:value,z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/).nullable().optional()),
  registrationNumber: optionalText(60),
  description: optionalText(2000),
  teamStructure: z.enum(["MANAGERS_AND_SALES", "SALES_ONLY"]),
}).strict();

const settingsSelect = {
  name: true, teamStructure: true, subscriptionStatus: true, trialStartedAt: true, trialEndsAt: true,
  addressLine1: true, addressLine2: true, locality: true, city: true, state: true, postalCode: true,
  country: true, primaryContactName: true, primaryPhone: true, contactEmail: true, logoObjectKey: true,
  alternatePhone: true, website: true, gstin: true, pan: true, registrationNumber: true, description: true,
  attendanceEnabled: true, gpsTrackingEnabled: true, checkoutRequiredBeforeNextCheckIn: true,
  attendanceGeofenceEnabled: true, attendanceReferenceLatitude: true, attendanceReferenceLongitude: true,
  attendanceGeofenceRadiusMeters: true, customerCheckInGeofenceEnabled: true,
  customerCheckInGeofenceRadiusMeters: true, travelRatePerKm: true,
  users: {
    where: { OR: [{ salesRole: "PRIMARY_ADMIN" as const }, { role: "COMPANY_ADMIN" as const }] },
    orderBy: { createdAt: "asc" as const },
    select: { phone: true, phoneVerifiedAt: true, email: true, emailVerifiedAt: true },
    take: 1,
  },
} satisfies Prisma.CompanySelect;

export async function mobileCompanyContext(principal: MobileAppPrincipal | MobilePrincipal) {
  const companyId = admin(principal);
  const [company, entitlement, prices] = await Promise.all([
    db.company.findUnique({ where: { id: companyId }, select: settingsSelect }),
    effectiveEntitlement(companyId),
    currentPrices(),
  ]);
  if (!company) throw new MobileCompanyError("NOT_FOUND", 404);
  const { logoObjectKey, users, ...companyFields } = company;
  const owner = Array.isArray(users) ? users[0] : undefined;
  const verifiedPrimaryPhone = owner?.phone && owner.phoneVerifiedAt ? owner.phone : null;
  const verifiedPrimaryEmail = owner?.email && owner.emailVerifiedAt ? owner.email.toLowerCase() : null;
  const effectivePrimaryPhone = verifiedPrimaryPhone ?? companyFields.primaryPhone;
  const effectiveContactEmail = verifiedPrimaryEmail ?? companyFields.contactEmail;
  return {
    company: {
      ...companyFields,
      primaryPhone: effectivePrimaryPhone,
      primaryPhoneVerified: Boolean(verifiedPrimaryPhone),
      contactEmail: effectiveContactEmail,
      contactEmailVerified: Boolean(verifiedPrimaryEmail),
      hasLogo: Boolean(logoObjectKey),
      profileComplete: profileComplete({ ...companyFields, primaryPhone: effectivePrimaryPhone, contactEmail: effectiveContactEmail } as unknown as Record<string, unknown>),
    },
    entitlement,
    prices,
    paymentProvider: cashfreeAvailable() ? cashfreeConfig().provider : "UNCONFIGURED",
    paymentMessage: cashfreeAvailable() ? (cashfreeConfig().environment === "production" ? "Secure online payment via Cashfree." : "Sandbox test payment — no real money is charged.") : "Online payment is currently unavailable.",
  };
}

export async function mobileUpdateCompany(principal: MobileAppPrincipal | MobilePrincipal, raw: unknown) {
  const companyId = admin(principal);
  if (!raw || typeof raw !== "object") throw new MobileCompanyError("INVALID_INPUT");
  const input = raw as Record<string, unknown>;
  if (typeof input.section !== "string" || !("data" in input)) throw new MobileCompanyError("INVALID_INPUT");
  if (input.section === "operations") {
    const data = companyOperationsSchema.parse(input.data);
    await db.company.updateMany({ where: { id: companyId }, data });
  } else if (input.section === "geofence") {
    const data = geofenceSettingsSchema.parse(input.data);
    await db.company.updateMany({ where: { id: companyId }, data: {
      ...data,
      attendanceReferenceLatitude: data.attendanceReferenceLatitude ?? null,
      attendanceReferenceLongitude: data.attendanceReferenceLongitude ?? null,
      attendanceGeofenceRadiusMeters: data.attendanceGeofenceRadiusMeters ?? null,
      customerCheckInGeofenceRadiusMeters: data.customerCheckInGeofenceRadiusMeters ?? null,
    } });
  } else if (input.section === "office_geofence") {
    const data = officeGeofenceSchema.parse(input.data);
    const existing = await db.company.findUnique({
      where: { id: companyId },
      select: { attendanceReferenceLatitude: true, attendanceReferenceLongitude: true },
    });
    if (data.attendanceGeofenceEnabled && (existing?.attendanceReferenceLatitude == null || existing?.attendanceReferenceLongitude == null)) {
      throw new MobileCompanyError("OFFICE_LOCATION_REQUIRED", 400);
    }
    await db.company.updateMany({
      where: { id: companyId },
      data: {
        attendanceGeofenceEnabled: data.attendanceGeofenceEnabled,
        ...(data.attendanceGeofenceRadiusMeters !== undefined ? { attendanceGeofenceRadiusMeters: data.attendanceGeofenceRadiusMeters } : {}),
      },
    });
  } else if (input.section === "office_location") {
    const data = officeLocationSchema.parse(input.data);
    await db.company.updateMany({
      where: { id: companyId },
      data: {
        attendanceReferenceLatitude: data.attendanceReferenceLatitude,
        attendanceReferenceLongitude: data.attendanceReferenceLongitude,
      },
    });
  } else if (input.section === "customer_geofence") {
    const data = customerGeofenceSchema.parse(input.data);
    await db.company.updateMany({
      where: { id: companyId },
      data: {
        customerCheckInGeofenceEnabled: data.customerCheckInGeofenceEnabled,
        ...(data.customerCheckInGeofenceRadiusMeters !== undefined ? { customerCheckInGeofenceRadiusMeters: data.customerCheckInGeofenceRadiusMeters } : {}),
      },
    });
  } else if (input.section === "travel") {
    const data = z.object({travelRatePerKm:z.coerce.number().finite().min(0).max(100000)}).strict().parse(input.data);
    const rate = new Prisma.Decimal(data.travelRatePerKm.toFixed(2));
    if (typeof db.$transaction === "function") {
      await db.$transaction(async tx => {
        const employees = typeof tx.user?.findMany === "function"
          ? await tx.user.findMany({ where: { companyId, travelAllowanceEnabled: true, travelRatePerKm: null }, select: { id: true }, orderBy: { id: "asc" } })
          : [];
        for (const employee of employees) {
          if (typeof tx.$queryRaw === "function") {
            await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id"=${employee.id}::uuid AND "companyId"=${companyId}::uuid FOR UPDATE`;
          }
        }
        await tx.company.updateMany({ where: { id: companyId }, data: { travelRatePerKm: rate } });
        for (const employee of employees) {
          await reconcileEmployeeTravelHistory(tx, companyId, employee.id);
        }
      }, { timeout: 120000 });
    } else {
      await db.company.updateMany({where:{id:companyId},data:{travelRatePerKm:rate}});
    }
  } else if (input.section === "profile") {
    const data = companyProfileSchema.parse(input.data);
    await db.$transaction(async tx => {
      const company=await lockBillingCompany(tx,companyId);
      if(company.teamStructure==="MANAGERS_AND_SALES"&&data.teamStructure==="SALES_ONLY"){
        const now=new Date(),[activeManagers,pendingManagerOrder,activeManagerSubscription]=await Promise.all([tx.user.count({where:{companyId,salesRole:"MANAGER",isActive:true,salesAccessActive:true}}),tx.billingOrder.findFirst({where:{companyId,status:"PENDING",managerSeats:{gt:0},OR:[{expiresAt:null},{expiresAt:{gt:now}}]},select:{id:true}}),tx.companySubscription.findFirst({where:{companyId,status:"ACTIVE",managerSeats:{gt:0},endsAt:{gt:now}},select:{id:true}})]);
        if(activeManagers>0||pendingManagerOrder||activeManagerSubscription)throw new MobileCompanyError("TEAM_STRUCTURE_CONFLICT",409);
      }
      const owner = typeof tx.user.findFirst === "function"
        ? await tx.user.findFirst({
          where: { companyId, OR: [{ salesRole: "PRIMARY_ADMIN" }, { role: "COMPANY_ADMIN" }] },
          orderBy: { createdAt: "asc" },
          select: { phone: true, phoneVerifiedAt: true, email: true, emailVerifiedAt: true },
        })
        : null;
      const verifiedPrimaryPhone = owner?.phone && owner.phoneVerifiedAt ? owner.phone : null;
      if (verifiedPrimaryPhone && data.primaryPhone && data.primaryPhone !== verifiedPrimaryPhone) {
        throw new MobileCompanyError("PRIMARY_PHONE_LOCKED", 403);
      }
      const resolvedPrimaryPhone = verifiedPrimaryPhone ?? data.primaryPhone ?? "";
      if (resolvedPrimaryPhone.length < 5) {
        throw new MobileCompanyError("INVALID_INPUT", 400);
      }
      const verifiedPrimaryEmail = owner?.email && owner.emailVerifiedAt ? owner.email.toLowerCase() : null;
      if (verifiedPrimaryEmail && data.contactEmail && data.contactEmail.toLowerCase() !== verifiedPrimaryEmail) {
        throw new MobileCompanyError("PRIMARY_EMAIL_LOCKED", 403);
      }
      const resolvedContactEmail = verifiedPrimaryEmail ?? data.contactEmail ?? "";
      if (!resolvedContactEmail) {
        throw new MobileCompanyError("INVALID_INPUT", 400);
      }
      await tx.company.updateMany({ where: { id: companyId }, data: {
        ...data,
        primaryPhone: resolvedPrimaryPhone,
        contactEmail: resolvedContactEmail,
        addressLine2: data.addressLine2 ?? null,
        locality: data.locality ?? null,
        alternatePhone: data.alternatePhone ?? null,
        website: data.website ?? null,
        gstin: data.gstin ?? null,
        pan: data.pan ?? null,
        registrationNumber: data.registrationNumber ?? null,
        description: data.description ?? null,
      } });
      await tx.branch.updateMany({
        where: { companyId, isPrimary: true },
        data: {
          addressLine1: data.addressLine1,
          addressLine2: data.addressLine2 ?? null,
          locality: data.locality ?? null,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
          country: data.country,
          phone: resolvedPrimaryPhone,
          email: resolvedContactEmail,
          gstin: data.gstin ?? null,
        },
      });
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } else throw new MobileCompanyError("INVALID_SECTION");
  return mobileCompanyContext(principal);
}

export async function mobileUpdateCompanyLogo(principal: MobilePrincipal, file: File) {
  const companyId = admin(principal);
  const company = await db.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) throw new MobileCompanyError("NOT_FOUND", 404);

  let logo: Buffer;
  try {
    logo = await processCompanyLogo(file);
  } catch {
    throw new MobileCompanyError("LOGO_INVALID", 400);
  }

  await storeReplacementCompanyLogo(companyId,logo);
  return mobileCompanyContext(principal);
}
