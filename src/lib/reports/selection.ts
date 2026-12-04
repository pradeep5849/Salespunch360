import { z } from "zod";
import { ReportValidationError, type SearchParams } from "./validation";

/** Repeated Web query keys and native comma-separated selections share one representation. */
export function selectedEmployeeIds(raw: SearchParams): string[] | undefined {
  const values = raw.employeeIds ?? raw.employeeId;
  if (values === undefined || values === "") return undefined;
  const entries = (Array.isArray(values) ? values : [values])
    .flatMap((value) => value.split(","))
    .filter(Boolean);
  if (!entries.length) return undefined;
  const ids = [...new Set(entries)];
  if (
    ids.length > 200 ||
    !ids.every((id) => z.string().guid().safeParse(id).success)
  )
    throw new ReportValidationError("INVALID_INPUT");
  return ids;
}

export function reportSearchParams(params: URLSearchParams): SearchParams {
  const result: SearchParams = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    result[key] = values.length > 1 ? values : values[0];
  }
  return result;
}

export function appendReportQuery(
  query: URLSearchParams,
  params: SearchParams,
  omit: readonly string[] = [],
) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || omit.includes(key)) continue;
    for (const entry of Array.isArray(value) ? value : [value])
      if (entry) query.append(key, entry);
  }
  return query;
}
