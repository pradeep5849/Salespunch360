import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  getAttendanceOverview: vi.fn(),
  getCurrentAttendance: vi.fn(),
}));

vi.mock("@/lib/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/lib/attendance/service", () => ({
  getAttendanceOverview: mocks.getAttendanceOverview,
  getCurrentAttendance: mocks.getCurrentAttendance,
}));
vi.mock("@/lib/logging", () => ({ logEvent: vi.fn() }));
vi.mock("./attendance-refresh", () => ({ AttendanceRefresh: () => <button>Refresh attendance</button> }));

import AttendancePage from "./page";

describe("attendance page overview authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAttendanceOverview.mockResolvedValue([]);
    mocks.getCurrentAttendance.mockResolvedValue(null);
  });

  it("loads the company overview for an Additional Admin despite its legacy FIELD_ADMIN role", async () => {
    mocks.requirePermission.mockResolvedValue({
      id: "additional-admin",
      role: "FIELD_ADMIN",
      salesRole: "ADMIN",
      managerType: null,
    });

    await AttendancePage();

    expect(mocks.getAttendanceOverview).toHaveBeenCalledOnce();
    expect(mocks.getCurrentAttendance).not.toHaveBeenCalled();
  });

  it("does not load a supervisory overview for Sales", async () => {
    mocks.requirePermission.mockResolvedValue({
      id: "sales",
      role: "SALES",
      salesRole: "SALES",
      managerType: null,
    });

    await AttendancePage();

    expect(mocks.getAttendanceOverview).not.toHaveBeenCalled();
    expect(mocks.getCurrentAttendance).toHaveBeenCalledOnce();
  });

  it("shows a scoped successful empty snapshot with the refresh time", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "manager", salesRole: "MANAGER", managerType: null });
    const html = renderToStaticMarkup(await AttendancePage());
    expect(html).toContain("Last refreshed <time");
    expect(html).toContain("No team members to show in your current scope.");
    expect(html).toContain("Refresh attendance");
  });

  it("offers recovery for a failed team load without publishing a fresh snapshot", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "manager", salesRole: "MANAGER", managerType: null });
    mocks.getAttendanceOverview.mockRejectedValueOnce(new Error("fixture failure"));
    const html = renderToStaticMarkup(await AttendancePage());
    expect(html).toContain("Team attendance could not be loaded.");
    expect(html).toContain("Refresh attendance");
    expect(html).not.toContain("Last refreshed");
    expect(html).not.toContain("No team members");
  });
});
