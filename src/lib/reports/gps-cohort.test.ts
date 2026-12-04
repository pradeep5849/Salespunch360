import { beforeEach, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ sessions: vi.fn(), scope: vi.fn() }));
const first = "00000000-0000-4000-8000-000000000001",
  second = "00000000-0000-4000-8000-000000000002";
vi.mock("@/lib/db", () => ({
  db: {
    company: { findUnique: async () => null },
    user: {
      findFirst: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        name: where.id === first ? "One" : "Two",
        salesRole: "SALES",
      }),
    },
    attendance: { findMany: m.sessions },
  },
}));
vi.mock("@/lib/branches/operational-scope", () => ({
  operationalBranchContext: async () => ({ branchId: "branch" }),
}));
vi.mock("./scope", () => ({
  reportActor: vi.fn(),
  reportEmployeeOptions: async () => [],
  resolveEmployeeScope: m.scope,
}));
import { gpsReport } from "./gps";
import type { ReportActor } from "./scope";
beforeEach(() => {
  m.scope.mockImplementation(async (_actor, requested) =>
    requested
      ? Array.isArray(requested)
        ? requested
        : [requested]
      : [first, second],
  );
  m.sessions.mockImplementation(async ({ where }) => [
    {
      id: where.userId,
      startedAt: new Date("2026-11-01T04:00:00Z"),
      endedAt: new Date("2026-11-01T05:00:00Z"),
      startLatitude: null,
      startLongitude: null,
      endLatitude: null,
      endLongitude: null,
      customerVisits: [],
      locationPoints: [0, 1].map((i) => ({
        id: `${where.userId}:${i}`,
        sequenceNumber: i,
        capturedAt: new Date(`2026-11-01T04:0${i}:00Z`),
        latitude: where.userId === first ? 12 : 22,
        longitude: 77 + i * 0.001,
        accuracyMeters: 5,
      })),
    },
  ]);
});
it("sums per-person distance without creating travel between different people", async () => {
  const result = await gpsReport(
    { date: "2026-11-01", employeeIds: [first, second] },
    {
      id: "admin",
      name: "Admin",
      companyId: "tenant-a",
      salesRole: "ADMIN",
    } as ReportActor,
  );
  expect(result.segments).toHaveLength(2);
  expect(result.points).toHaveLength(4);
  expect(result.routeDistanceMeters).toBeGreaterThan(180);
  expect(result.routeDistanceMeters).toBeLessThan(250);
  expect(m.sessions).toHaveBeenCalledTimes(2);
  for (const [args] of m.sessions.mock.calls)
    expect(args.where).toMatchObject({
      companyId: "tenant-a",
      branchId: "branch",
    });
  expect(
    "employeeReports" in result &&
      result.employeeReports?.map((row) => row.employee?.name),
  ).toEqual(["One", "Two"]);
});
