import { ReportValidationError, type SearchParams } from "./validation";

export const wasReportGenerated = (params: SearchParams) =>
  params.generate === "1";
/** Filter controls never invent dates on first open or Reset. Execution validates dates separately. */
export function draftReportFilters(raw: SearchParams) {
  const one = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  return {
    startText: one(raw.start) ?? "",
    endText: one(raw.end) ?? "",
    employeeId: one(raw.employeeId),
    q: one(raw.q),
  };
}
export function requireReportDates(raw: SearchParams, singleDay = false) {
  if (singleDay ? !raw.date : !raw.start || !raw.end)
    throw new ReportValidationError("INVALID_INPUT");
}
