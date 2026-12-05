import { describe, it, expect } from "vitest";
import {
  selectedEmployeeIds,
  reportSearchParams,
  appendReportQuery,
} from "./selection";
import {
  draftReportFilters,
  wasReportGenerated,
  requireReportDates,
} from "./request";
import { reportPageHref } from "./page-href";
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
describe("report draft versus generated selection", () => {
  it("keeps dates blank and never treats dates alone as submission", () => {
    expect(draftReportFilters({})).toMatchObject({
      startText: "",
      endText: "",
    });
    expect(wasReportGenerated({ start: "2026-01-01", end: "2026-01-31" })).toBe(
      false,
    );
    expect(wasReportGenerated({ generate: "1" })).toBe(true);
  });
  it("supports legacy single, native multiple, repeated Web IDs, and All", () => {
    expect(selectedEmployeeIds({ employeeId: a })).toEqual([a]);
    expect(selectedEmployeeIds({ employeeIds: `${a},${b}` })).toEqual([a, b]);
    expect(selectedEmployeeIds({ employeeIds: [a, b, a] })).toEqual([a, b]);
    expect(selectedEmployeeIds({ employeeIds: "" })).toBeUndefined();
  });
  it("rejects malformed or excessively large selections", () => {
    expect(() =>
      selectedEmployeeIds({ employeeIds: [a, "other-company"] }),
    ).toThrow();
    expect(() =>
      selectedEmployeeIds({
        employeeIds: Array.from(
          { length: 201 },
          (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        ),
      }),
    ).toThrow();
  });
  it("preserves the entire cohort and report-specific filters in pagination and exports", () => {
    const raw = {
      generate: "1",
      employeeIds: [a, b],
      start: "2026-01-01",
      end: "2026-01-31",
      status: "COMPLETED",
      sentiment: "POSITIVE",
      page: "1",
    };
    const page = new URLSearchParams(reportPageHref(raw, 2));
    expect(page.getAll("employeeIds")).toEqual([a, b]);
    expect(page.get("generate")).toBe("1");
    expect(reportSearchParams(page)).toMatchObject({ ...raw, page: "2" });
    const exportQuery = appendReportQuery(new URLSearchParams(), raw, ["page"]);
    expect(exportQuery.getAll("employeeIds")).toEqual([a, b]);
    expect(exportQuery.has("page")).toBe(false);
  });
  it("requires dates at the interactive execution boundary", () => {
    expect(() => requireReportDates({})).toThrow();
    expect(() => requireReportDates({ start: "2026-01-01" })).toThrow();
    expect(() =>
      requireReportDates({ date: "2026-01-01" }, true),
    ).not.toThrow();
  });
});
