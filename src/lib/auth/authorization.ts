import type { Prisma, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, type AuthenticatedUser } from "./session";
import { db } from "@/lib/db";
import { requiresFirstUsePhoneVerification } from "./first-use-phone-policy";
import { canAccessAccountWorkspace, canAccessSalesWorkspace } from "./workspace-policy";
import { canUsePermission, canUsePermissionForMutation, type Permission } from "./permissions";
import { getCompanyOnboardingStatus, OnboardingRequiredError } from "./onboarding-gate";

export { OnboardingRequiredError };

export class AuthorizationError extends Error {
  constructor() { super("Not authorized"); this.name = "AuthorizationError"; }
}

export class AuthenticationError extends Error {
  constructor() { super("AUTHENTICATION_REQUIRED"); this.name = "AuthenticationError"; }
}

async function enforceFirstUsePhoneGate(user: AuthenticatedUser, mutation: boolean) {
  if (process.env.FIRST_USE_PHONE_VERIFICATION_ENABLED !== "true" || !user.companyId || user.role === "SUPER_ADMIN") return;
  const state = await db.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true, companyId: true, phone: true, phoneVerifiedAt: true },
  });
  // A missing account record must not bypass mandatory first-use verification.
  if (!state) throw new AuthorizationError();
  if (requiresFirstUsePhoneVerification(state)) {
    if (mutation) throw new AuthorizationError();
    redirect("/verify-mobile");
  }
}

async function enforceCompanyOnboardingGate(user: AuthenticatedUser, mutation: boolean) {
  if (!user.companyId || user.role === "SUPER_ADMIN") return;
  const status = await getCompanyOnboardingStatus(user.companyId);
  if (!status.unlocked) {
    if (mutation) throw new OnboardingRequiredError(status.missing);
    redirect("/workspace/onboarding");
  }
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/sign-in");
  await enforceFirstUsePhoneGate(user, false);
  return user;
}

/** Authenticate a Server Action without emitting a NEXT_REDIRECT control-flow error. */
export async function requireUserForMutation(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) throw new AuthenticationError();
  await enforceFirstUsePhoneGate(user, true);
  return user;
}

export async function requireRoleForMutation(...roles: Role[]) {
  const user = await requireUserForMutation();
  if (!roles.includes(user.role)) throw new AuthorizationError();
  return user;
}

export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new AuthorizationError();
  return user;
}

/** Authorize only the platform identity, never a tenant-attached role value. */
export async function requireGlobalSuperAdmin() {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN" || user.companyId !== null) throw new AuthorizationError();
  return user;
}

/** Non-redirecting Server Action counterpart for platform administration. */
export async function requireGlobalSuperAdminForMutation() {
  const user = await requireUserForMutation();
  if (user.role !== "SUPER_ADMIN" || user.companyId !== null) throw new AuthorizationError();
  return user;
}

export async function requireTenantUser() {
  const user = await requireUser();
  if (user.role === "SUPER_ADMIN" || !user.companyId) throw new AuthorizationError();
  return { ...user, companyId: user.companyId };
}

export async function requireTenantUserForMutation() {
  const user = await requireUserForMutation();
  if (user.role === "SUPER_ADMIN" || !user.companyId) throw new AuthorizationError();
  return { ...user, companyId: user.companyId };
}

/** Build server-derived filters for every company-owned query; never accepts a browser tenant ID. */
export async function tenantWhere(where: Prisma.UserWhereInput = {}): Promise<Prisma.UserWhereInput> {
  const { companyId } = await requireTenantUser();
  return { ...where, companyId };
}

export function assertSameTenant(user: AuthenticatedUser, recordCompanyId: string) {
  if (!user.companyId || user.companyId !== recordCompanyId) throw new AuthorizationError();
}

/** Sales-only authorization boundary. Tenant membership by itself never grants Sales access. */
export async function requireSalesWorkspace() {
  const user = await requireUser();
  if (!user.companyId) throw new AuthorizationError();
  const company = await db.company.findUnique({ where: { id: user.companyId }, select: { productEdition: true } });
  if (!company || !canAccessSalesWorkspace(user, company.productEdition)) throw new AuthorizationError();
  await enforceCompanyOnboardingGate(user, false);
  return { ...user, companyId: user.companyId };
}

/** Mutation counterpart of requireSalesWorkspace; never redirects. */
export async function requireSalesWorkspaceForMutation() {
  const user = await requireUserForMutation();
  if (!user.companyId) throw new AuthorizationError();
  const company = await db.company.findUnique({ where: { id: user.companyId }, select: { productEdition: true } });
  if (!company || !canAccessSalesWorkspace(user, company.productEdition)) throw new AuthorizationError();
  await enforceCompanyOnboardingGate(user, true);
  return { ...user, companyId: user.companyId };
}

/** Account-only authorization boundary. Tenant membership by itself never grants Account access. */
export async function requireAccountWorkspace() {
  const user = await requireUser();
  if (!user.companyId) throw new AuthorizationError();
  const company = await db.company.findUnique({ where: { id: user.companyId }, select: { productEdition: true } });
  if (!company || !canAccessAccountWorkspace(user, company.productEdition)) throw new AuthorizationError();
  await enforceCompanyOnboardingGate(user, false);
  return { ...user, companyId: user.companyId };
}

/** Mutation counterpart of requireAccountWorkspace; never redirects. */
export async function requireAccountWorkspaceForMutation() {
  const user = await requireUserForMutation();
  if (!user.companyId) throw new AuthorizationError();
  const company = await db.company.findUnique({ where: { id: user.companyId }, select: { productEdition: true } });
  if (!company || !canAccessAccountWorkspace(user, company.productEdition)) throw new AuthorizationError();
  await enforceCompanyOnboardingGate(user, true);
  return { ...user, companyId: user.companyId };
}

async function authorizePermission(user: AuthenticatedUser, permission: Permission, mutation=false) {
  if (permission === "PROFILE_SELF") {
    if (!canUsePermission(user, null, permission)) throw new AuthorizationError();
    return user;
  }
  if (!user.companyId) throw new AuthorizationError();
  const company = await db.company.findUnique({ where: { id: user.companyId }, select: { productEdition: true } });
  if (!company || !(mutation ? canUsePermissionForMutation(user, company.productEdition, permission) : canUsePermission(user, company.productEdition, permission))) throw new AuthorizationError();
  return { ...user, companyId: user.companyId };
}

/** Uses only the authenticated identity and the Company's authoritative edition. */
export async function requirePermission(permission: Permission) {
  return authorizePermission(await requireUser(), permission);
}

/** Server Action counterpart; authentication and authorization failures never redirect. */
export async function requirePermissionForMutation(permission: Permission) {
  return authorizePermission(await requireUserForMutation(), permission, true);
}
