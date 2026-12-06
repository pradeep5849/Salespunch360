export const REPORT_RESULT_LIMIT_EXCEEDED = "REPORT_RESULT_LIMIT_EXCEEDED";
export const REPORT_RESULT_LIMIT_MESSAGE =
  "This report contains too much data to generate at once. Narrow the date range or add filters, then try again.";

export function isReportResultLimitError(error: unknown): error is Error {
  return error instanceof Error && error.message === REPORT_RESULT_LIMIT_EXCEEDED;
}
