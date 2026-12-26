import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  companyFindUnique: vi.fn(),
  companyUpdateMany: vi.fn(),
  transaction: vi.fn(),
  effectiveEntitlement: vi.fn(),
  currentPrices: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    company: {
      findUnique: mocks.companyFindUnique,
      updateMany: mocks.companyUpdateMany,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/billing/entitlement", () => ({
  effectiveEntitlement: mocks.effectiveEntitlement,
}));

vi.mock("@/lib/billing/service", () => ({
  currentPrices: mocks.currentPrices,
}));

import {
  customerGeofenceSchema,
  geofenceSettingsSchema,
  officeGeofenceSchema,
  officeLocationSchema,
} from "./validation";
import { MobileCompanyError, mobileUpdateCompany } from "@/lib/mobile/company";

const principal = {
  id: "u1",
  companyId: "c1",
  email: "admin@example.com",
  name: "Admin",
  role: "COMPANY_ADMIN" as const,
  salesRole: "PRIMARY_ADMIN" as const,
  accountRole: "ACCOUNT_ADMIN" as const,
  managerType: null,
  salesAccessActive: true,
  accountAccessActive: true,
  branchAccessScope: "ALL_BRANCHES" as const,
  branchIds: [],
  phoneVerifiedAt: new Date(),
  emailVerifiedAt: new Date(),
  profileComplete: true,
};

const baseCompanyRecord = {
  name: "Acme",
  teamStructure: "MANAGERS_AND_SALES",
  subscriptionStatus: "ACTIVE",
  trialStartedAt: null,
  trialEndsAt: null,
  addressLine1: "1 Main St",
  addressLine2: null,
  locality: null,
  city: "Hyderabad",
  state: "TS",
  postalCode: "500001",
  country: "India",
  primaryContactName: "Admin",
  primaryPhone: "+919876543210",
  contactEmail: "admin@example.com",
  logoObjectKey: null,
  alternatePhone: null,
  website: null,
  gstin: null,
  pan: null,
  registrationNumber: null,
  description: null,
  attendanceEnabled: true,
  gpsTrackingEnabled: true,
  checkoutRequiredBeforeNextCheckIn: false,
  attendanceGeofenceEnabled: false,
  attendanceReferenceLatitude: null,
  attendanceReferenceLongitude: null,
  attendanceGeofenceRadiusMeters: null,
  customerCheckInGeofenceEnabled: true,
  customerCheckInGeofenceRadiusMeters: 50,
  travelRatePerKm: null,
  users: [],
};

describe("C10 — Independent Geofence & Operational Settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.effectiveEntitlement.mockResolvedValue({ state: "ACTIVE" });
    mocks.currentPrices.mockResolvedValue([]);
    mocks.companyUpdateMany.mockResolvedValue({ count: 1 });
  });

  it("allows enabling customer check-in geofence with 50m radius independently of office geofence", () => {
    const parsed = customerGeofenceSchema.parse({
      customerCheckInGeofenceEnabled: true,
      customerCheckInGeofenceRadiusMeters: 50,
    });
    expect(parsed).toEqual({
      customerCheckInGeofenceEnabled: true,
      customerCheckInGeofenceRadiusMeters: 50,
    });
  });

  it("rejects partial office coordinates in combined geofenceSettingsSchema", () => {
    const res = geofenceSettingsSchema.safeParse({
      attendanceGeofenceEnabled: false,
      attendanceReferenceLatitude: 17.385,
      attendanceReferenceLongitude: undefined,
      attendanceGeofenceRadiusMeters: 50,
      customerCheckInGeofenceEnabled: true,
      customerCheckInGeofenceRadiusMeters: 50,
    });
    expect(res.success).toBe(false);
  });

  it("validates officeLocationSchema requires both valid coordinates", () => {
    expect(
      officeLocationSchema.safeParse({
        attendanceReferenceLatitude: 17.385044,
        attendanceReferenceLongitude: 78.486671,
      }).success,
    ).toBe(true);
    expect(
      officeLocationSchema.safeParse({
        attendanceReferenceLatitude: 95,
        attendanceReferenceLongitude: 78.486671,
      }).success,
    ).toBe(false);
  });

  it("validates officeGeofenceSchema requires radius when enabled", () => {
    expect(
      officeGeofenceSchema.safeParse({
        attendanceGeofenceEnabled: true,
        attendanceGeofenceRadiusMeters: 50,
      }).success,
    ).toBe(true);
    expect(
      officeGeofenceSchema.safeParse({
        attendanceGeofenceEnabled: true,
      }).success,
    ).toBe(false);
  });

  it("saves customer_geofence via mobile API without clearing office settings or requiring office lat/lng", async () => {
    mocks.companyFindUnique.mockResolvedValue(baseCompanyRecord);
    await mobileUpdateCompany(principal, {
      section: "customer_geofence",
      data: { customerCheckInGeofenceEnabled: true, customerCheckInGeofenceRadiusMeters: 50 },
    });
    expect(mocks.companyUpdateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: {
        customerCheckInGeofenceEnabled: true,
        customerCheckInGeofenceRadiusMeters: 50,
      },
    });
  });

  it("rejects enabling office_geofence when office coordinates are not saved yet", async () => {
    mocks.companyFindUnique.mockResolvedValueOnce({
      attendanceReferenceLatitude: null,
      attendanceReferenceLongitude: null,
    });
    await expect(
      mobileUpdateCompany(principal, {
        section: "office_geofence",
        data: { attendanceGeofenceEnabled: true, attendanceGeofenceRadiusMeters: 50 },
      }),
    ).rejects.toThrow(MobileCompanyError);
    expect(mocks.companyUpdateMany).not.toHaveBeenCalled();
  });

  it("saves office_location without overwriting geofence toggles or radii", async () => {
    mocks.companyFindUnique.mockResolvedValue({
      ...baseCompanyRecord,
      attendanceReferenceLatitude: 17.385,
      attendanceReferenceLongitude: 78.4867,
    });
    await mobileUpdateCompany(principal, {
      section: "office_location",
      data: { attendanceReferenceLatitude: 17.385, attendanceReferenceLongitude: 78.4867 },
    });
    expect(mocks.companyUpdateMany).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: {
        attendanceReferenceLatitude: 17.385,
        attendanceReferenceLongitude: 78.4867,
      },
    });
  });
});

describe("C10 & C11 — Android & Web synchronization contracts", () => {
  it("enables encodeDefaults in Android ApiClient and uses Double? for office coordinates", () => {
    const apiClient = readFileSync(
      "android/app/src/main/java/com/salespunch360/mobile/data/ApiClient.kt",
      "utf8",
    );
    const models = readFileSync(
      "android/app/src/main/java/com/salespunch360/mobile/data/Models.kt",
      "utf8",
    );
    expect(apiClient).toContain("encodeDefaults=true");
    expect(models).toContain("attendanceReferenceLatitude:Double?=null");
    expect(models).toContain("attendanceReferenceLongitude:Double?=null");
  });

  it("synchronizes Android DashboardViewModel and Web Dashboard with Operational Settings GPS state", () => {
    const dashboardVm = readFileSync(
      "android/app/src/main/java/com/salespunch360/mobile/DashboardViewModel.kt",
      "utf8",
    );
    const overview = readFileSync(
      "android/app/src/main/java/com/salespunch360/mobile/ui/AdminOverviewScreen.kt",
      "utf8",
    );
    const liveCard = readFileSync(
      "android/app/src/main/java/com/salespunch360/mobile/ui/LiveTrackingCard.kt",
      "utf8",
    );
    const attendanceAction = readFileSync("src/app/actions/attendance.ts", "utf8");
    const webDashboard = readFileSync("src/app/workspace/page.tsx", "utf8");

    expect(dashboardVm).toContain("CompanySettingsEvents.version.collect");
    expect(overview).toContain("LaunchedEffect(Unit) { vm.load() }");
    expect(liveCard).toContain("no eligible Sales employees");
    expect(attendanceAction).toContain('revalidatePath("/workspace")');
    expect(webDashboard).toContain("d.company.gpsTrackingEnabled");
  });
});
