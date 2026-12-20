import {canMarkPersonalAttendance} from "@/lib/attendance/role-policy";
import { AttendanceRefresh } from "./attendance-refresh";
import type { Metadata } from "next";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { getAttendanceOverview, getCurrentAttendance } from "@/lib/attendance/service";
import { operationalBranchContext } from "@/lib/branches/operational-scope";
import { db } from "@/lib/db";
import { indiaDateText, parseIndiaBusinessDate } from "@/lib/follow-up-tasks/date";
import { logEvent } from "@/lib/logging";
import { AttendanceControls } from "./attendance-controls";

export const metadata: Metadata = { title: "Attendance" };
const istTime=(value:Date)=>`${value.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST`;

async function loadTeamAttendance(user: { id: string; companyId?: string | null }) {
  try {
    const people = await getAttendanceOverview();
    const latestEndByUser = new Map<string, Date>();
    if (people.length && user.companyId) {
      const branch = await operationalBranchContext({ id: user.id, companyId: user.companyId });
      const today = parseIndiaBusinessDate(indiaDateText());
      const tomorrow = new Date(today.getTime() + 86_400_000);
      const ended = await db.attendance.findMany({
        where: {
          companyId: user.companyId,
          branchId: branch.branchId,
          userId: { in: people.map((person) => person.id) },
          endedAt: { gte: today, lt: tomorrow },
        },
        orderBy: { endedAt: "desc" },
        select: { userId: true, endedAt: true },
      });
      for (const attendance of ended) {
        if (attendance.endedAt && !latestEndByUser.has(attendance.userId)) {
          latestEndByUser.set(attendance.userId, attendance.endedAt);
        }
      }
    }
    return { people, latestEndByUser, refreshedAt: new Date() };
  } catch {
    logEvent("error", { category: "ATTENDANCE_OVERVIEW_LOAD_FAILED" });
    return null;
  }
}

export default async function AttendancePage() {
  const user = await requirePermission("SALES_ATTENDANCE");
  const isEmployee = canMarkPersonalAttendance(user);
  const canViewOverview =
    user.salesRole === "PRIMARY_ADMIN" ||
    user.salesRole === "ADMIN" ||
    user.salesRole === "MANAGER";
  const current = isEmployee ? await getCurrentAttendance() : null;
  const overview = canViewOverview ? await loadTeamAttendance(user) : null;
  const employeeBranches = isEmployee && user.companyId ? await operationalBranchContext({id:user.id,companyId:user.companyId}) : null;
  const branchChoices = employeeBranches && user.companyId ? await db.branch.findMany({where:{companyId:user.companyId,id:{in:employeeBranches.branchIds}},select:{id:true,name:true}}) : [];
  return (
    <main className="attendance-shell">
      <section className="attendance-content">
        <WorkspacePageHeader title="Attendance" backHref="/workspace" />
        {current && <AttendanceControls
          initialOpen={Boolean(current.attendance)}
          startedAt={current.attendance?.startedAt.toISOString()}
          gpsEnabled={current.settings.gpsTrackingEnabled}
          geofenceEnabled={current.settings.attendanceGeofenceEnabled}
          attendanceEnabled={current.settings.attendanceEnabled}
          pointCount={current.attendance?._count.locationPoints ?? 0}
          branches={branchChoices}
        />}
        {canViewOverview && (
          <section className="attendance-overview" aria-labelledby="team-attendance-title">
            <h2 id="team-attendance-title">Team attendance</h2>
            <p className="muted">{user.salesRole === "MANAGER"
              ? "Current attendance status of your assigned sales team."
              : "Current attendance state for your company."}</p>
            <AttendanceRefresh />
            {overview ? (
              <>
                <p role="status">Last refreshed <time dateTime={overview.refreshedAt.toISOString()}>{istTime(overview.refreshedAt)}</time></p>
                {overview.people.length === 0 && <p>No team members to show in your current scope.</p>}
                <div className="attendance-list">
                  {overview.people.map((employee) => {
                    const open = employee.attendances[0];
                    const endedAt = overview.latestEndByUser.get(employee.id);
                    return (
                      <article key={employee.id}>
                        <div className="avatar">{employee.name.charAt(0)}</div>
                        <div>
                          <strong>{employee.name}</strong>
                          <span>{employee.salesRole === "MANAGER" ? "Manager" : employee.designation?.toLowerCase() === "telecaller" ? "Telecaller" : "Sales"} · {employee.isActive ? "Active employee" : "Inactive employee"}</span>
                        </div>
                        <div className={open ? "working-pill" : "off-pill"}>
                          {open
                            ? `Working since ${istTime(open.startedAt)} · ${open._count.locationPoints} points`
                            : endedAt ? `Attendance ended at ${istTime(endedAt)}` : "Not working today"}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            ) : <p role="alert">Team attendance could not be loaded. Refresh attendance to try again.</p>}
          </section>
        )}
      </section>
    </main>
  );
}
