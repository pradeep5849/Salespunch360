import { AuthorizationError } from "@/lib/auth/authorization";
import { reportActor } from "@/lib/reports/scope";
import { reportFilterOptions } from "@/lib/reports/options";
export async function GET(request: Request) {
  const type = new URL(request.url).searchParams.get("type") ?? "attendance";
  try {
    const actor = await reportActor(
      type === "attendance" ? "SALES_ATTENDANCE" : "SALES_REPORTS",
    );
    return Response.json(await reportFilterOptions(actor, type), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof AuthorizationError
            ? "NOT_AUTHORIZED"
            : "REPORT_OPTIONS_UNAVAILABLE",
      },
      {
        status:
          error instanceof AuthorizationError
            ? 403
            : error instanceof Error && error.message === "INVALID_REPORT"
              ? 400
              : 503,
      },
    );
  }
}
