import { db } from "@/lib/db";
import { operationalBranchContext } from "@/lib/branches/operational-scope";
import { targetOptionsForActor } from "@/lib/targets/service";
import {
  attendanceEmployeeOptions,
  reportEmployeeOptions,
  type ReportActor,
} from "./scope";

export const SALES_REPORT_TYPES = [
  "attendance",
  "check-ins",
  "advanced-check-ins",
  "leads",
  "gps",
  "geofence",
  "targets",
  "expenses",
] as const;
export async function reportFilterOptions(actor: ReportActor, type: string) {
  if (type === "geofence-breaches") type = "geofence";
  if (!(SALES_REPORT_TYPES as readonly string[]).includes(type))
    throw new Error("INVALID_REPORT");
  const employees =
    type === "attendance"
      ? await attendanceEmployeeOptions(actor)
      : type === "targets"
        ? (await targetOptionsForActor(actor)).map((user) => ({
            ...user,
            isActive: true,
          }))
        : await reportEmployeeOptions(actor);
  const branches = await operationalBranchContext(actor);
  const customers = type.includes("check-ins")
    ? await db.customer.findMany({
        where: { companyId: actor.companyId, branchId: branches.branchId },
        select: { id: true, name: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      })
    : [];
  return { employees, customers };
}
