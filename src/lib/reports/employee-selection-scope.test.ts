import { beforeEach, describe, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ users: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findMany: m.users } } }));
vi.mock("@/lib/auth/authorization", () => ({
  AuthorizationError: class extends Error {},
  requirePermission: vi.fn(),
}));
import {
  resolveEmployeeScope,
  resolveAttendanceEmployeeScope,
  type ReportActor,
} from "./scope";
const actor = (
  salesRole: ReportActor["salesRole"],
  managerType: ReportActor["managerType"] = null,
): ReportActor => ({
  id: "self",
  name: "Self",
  companyId: "company-a",
  salesRole,
  managerType,
});
beforeEach(() => {
  m.users.mockReset();
  m.users.mockResolvedValue([{ id: "one" }, { id: "two" }]);
});
describe("single/multiple/All authorized employees", () => {
  for (const role of ["PRIMARY_ADMIN", "ADMIN", "MANAGER"] as const)
    it(`${role} keeps company/hierarchy predicates for a cohort`, async () => {
      expect(
        await resolveEmployeeScope(actor(role, "FIELD_MANAGER"), [
          "one",
          "two",
        ]),
      ).toEqual(["one", "two"]);
      expect(m.users).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            companyId: "company-a",
            id: { in: ["one", "two"] },
          }),
        }),
      );
    });
  it("rejects the entire cohort rather than silently intersecting unauthorized employees", async () => {
    await expect(
      resolveEmployeeScope(actor("ADMIN"), ["one", "foreign-company"]),
    ).rejects.toThrow();
  });
  it("retains office-manager direct-report scope", async () => {
    await resolveEmployeeScope(actor("MANAGER", "MANAGER_ONLY"), [
      "one",
      "two",
    ]);
    expect(m.users.mock.calls[0][0].where).toMatchObject({
      companyId: "company-a",
      managerId: "self",
    });
  });
  it("All remains inside visibility scope", async () => {
    await resolveEmployeeScope(actor("ADMIN"));
    expect(m.users.mock.calls[0][0].where).toMatchObject({
      companyId: "company-a",
      salesRole: { in: ["MANAGER", "SALES"] },
    });
  });
  it("Sales cannot select another employee even with multi syntax", async () => {
    await expect(
      resolveEmployeeScope(actor("SALES"), ["self", "one"]),
    ).rejects.toThrow();
    expect(await resolveEmployeeScope(actor("SALES"))).toEqual(["self"]);
    expect(m.users).not.toHaveBeenCalled();
  });
  it("attendance cohorts retain the independent Telecaller/manager visibility policy", async () => {
    expect(
      await resolveAttendanceEmployeeScope(actor("ADMIN"), ["one", "two"]),
    ).toEqual(["one", "two"]);
    expect(m.users.mock.calls[0][0].where.AND[0]).toMatchObject({
      companyId: "company-a",
    });
    await expect(
      resolveAttendanceEmployeeScope(actor("ADMIN"), ["foreign"]),
    ).rejects.toThrow();
  });
});
