import {BranchOnly,BranchText} from "@/components/workspace/branch-presentation";
import {
  dashboardLinks,
  signedTrendPercent,
} from "@/lib/account/dashboard-links";
import Link from "next/link";
import {
  AccountCard,
  AccountPageHeader,
} from "@/components/account/account-shell";
import { requirePermission } from "@/lib/auth/authorization";
import { resolveAccountBranchContext } from "@/lib/account/branch-context";
import { accountBranchDashboard } from "@/lib/account/branch-dashboard";
import {Money} from "@/components/account/account-ui";
import {AccountDate} from "@/components/account/display-preferences";
import { db } from "@/lib/db";
import { dashboardCardVisibility } from "@/lib/account/dashboard-policy";
type Query = { branchId?: string; scope?: string; view?: string };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const rawActor = await requirePermission("ACCOUNT_DASHBOARD"),
    actor = { ...rawActor, companyId: rawActor.companyId! },
    query = await searchParams,
    resolved = await resolveAccountBranchContext(actor, {
      branchId: query.branchId,
      scope: query.scope,
    }),
    now = new Date(),
    year = await db.financialYear.findFirst({
      where: { companyId: actor.companyId, status: "OPEN" },
      orderBy: { startDate: "desc" },
      select: { name: true, startDate: true },
    }),
    from =
      year?.startDate ??
      new Date(
        Date.UTC(now.getUTCFullYear() - (now.getUTCMonth() < 3 ? 1 : 0), 3, 1),
      ),
    data = await accountBranchDashboard(
      actor,
      resolved.context,
      from,
      now,
      query.view === "full" ? "FULL" : "SUMMARY",
    ),
    title =
      resolved.context.mode === "COMPANY"
        ? "Company Consolidated Dashboard"
        : `${resolved.context.branchName} Dashboard`,
    period = year?.name ?? <AccountDate value={from.toISOString()}/>;
  if (data.projectOnly)
    return (
      <>
        <AccountPageHeader
          title={<BranchText multiple={title} single="Dashboard"/>}
          subtitle={<>Authorized Projects · {period}</>}
        />
        <section className="account-stat-grid">
          <AccountCard>
            <small>Assigned projects</small>
            <strong>{data.projects}</strong>
          </AccountCard>
          <AccountCard>
            <small>Project value</small>
            <strong><Money value={data.projectValue}/></strong>
          </AccountCard>
        </section>
      </>
    );
  const modules = data.modules ?? [];
  const visible = dashboardCardVisibility(modules);
  const itemsEnabled = data.itemsEnabled ?? false;
  const links = dashboardLinks(
    actor.accountRole,
    modules,
    itemsEnabled,
    resolved.context,
    from,
    now,
  );
  return (
    <>
      <AccountPageHeader
        title={<BranchText multiple={title} single="Dashboard"/>}
        subtitle={<>Current Financial Year · {period}</>}
      />
      <div className="account-dashboard-modern">
        {visible.sales && (
          <AccountCard className="account-sale-overview">
            <small>SALE OVERVIEW · CURRENT MONTH</small>
            <h2>Sales revenue</h2>
            <strong><Money value={data.currentMonthSales}/></strong>
            <p>
              {data.salesGrowthPercent === null
                ? "Previous-period comparison becomes available after the first recorded month."
                : `${data.salesGrowthPercent.gte(0) ? "↑" : "↓"} ${data.salesGrowthPercent.abs().toString()}% from previous month`}
            </p>
            {(() => {
              const vals = data.salesTrend.map((r) => Number(r.total.toString()) || 0);
              const minV = Math.min(0, ...vals);
              const maxV = Math.max(1, ...vals);
              const span = Math.max(1, maxV - minV);
              const w = 360;
              const h = 110;
              const padX = 24;
              const padTop = 14;
              const padBottom = 26;
              const plotH = h - padTop - padBottom;
              const step = data.salesTrend.length > 1 ? (w - padX * 2) / (data.salesTrend.length - 1) : 0;
              const coords = data.salesTrend.map((point, idx) => {
                const v = Number(point.total.toString()) || 0;
                const x = padX + idx * step;
                const y = padTop + plotH - ((v - minV) / span) * plotH;
                return { x, y, v, month: point.month };
              });
              const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
              const zeroY = padTop + plotH - ((0 - minV) / span) * plotH;
              return (
                <svg
                  className="account-mini-chart-svg"
                  viewBox={`0 0 ${w} ${h}`}
                  role="img"
                  aria-label="Six month sales trend"
                  style={{ width: "100%", height: "auto", maxHeight: 130, display: "block", margin: "12px 0" }}
                >
                  <line x1={padX} x2={w - padX} y1={zeroY} y2={zeroY} stroke="#d0d5dd" strokeWidth="1" />
                  {coords.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#E96912"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={poly}
                    />
                  )}
                  {coords.map((c) => (
                    <g key={c.month}>
                      <circle cx={c.x} cy={c.y} r="3.5" fill={c.v < 0 ? "#b42318" : "#E96912"} />
                      <text x={c.x} y={h - 6} textAnchor="middle" fontSize="10" fill="#667085">
                        {c.month}
                      </text>
                    </g>
                  ))}
                </svg>
              );
            })()}
            <ul aria-label="Exact monthly sales values">
              {data.salesTrend.map((point) => (
                <li key={point.month}>
                  {point.month}: <Money value={point.total}/>
                </li>
              ))}
            </ul>
          </AccountCard>
        )}
        <section className="account-dashboard-pair">
          {visible.expenses && (
            <AccountCard>
              <small>EXPENSES</small>
              <h2><Money value={data.currentMonthExpenses}/></h2>
              <p>Posted this month</p>
            </AccountCard>
          )}
          <AccountCard>
            <small>CASH &amp; BANK</small>
            <h2><Money value={data.cashBank}/></h2>
            <p>
              Cash in hand: <Money value={data.cash}/> · Bank:{" "}
              <Money value={data.bank}/>
            </p>
            <p>
              Ledger-backed balance as of <AccountDate value={now.toISOString()}/>;
              includes inactive accounts with historical balances.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <Link href="/workspace/account/money/cash-in-hand">Cash In-Hand →</Link>
              <Link href="/workspace/account/money/bank-accounts">Bank Accounts →</Link>
              {links.cashBank && (
                <Link href={links.cashBank}>Report →</Link>
              )}
            </div>
          </AccountCard>
          {(data.receivables !== undefined || data.payables !== undefined) && (
            <AccountCard>
              <small>RECEIVABLES &amp; PAYABLES</small>
              <div className="account-breakdown-row">
                <span>Receivables</span>
                <strong><Money value={data.receivables ?? 0}/></strong>
              </div>
              <div className="account-breakdown-row">
                <span>Vendor payables</span>
                <strong><Money value={data.payables ?? 0}/></strong>
              </div>
            </AccountCard>
          )}
          {data.openCheques && (
            <AccountCard>
              <small>OPEN CHEQUES</small>
              <h2>
                {data.openCheques.receivedCount + data.openCheques.issuedCount} open
              </h2>
              <p>
                Received: {data.openCheques.receivedCount} (<Money value={data.openCheques.receivedAmount}/>) · Issued: {data.openCheques.issuedCount} (<Money value={data.openCheques.issuedAmount}/>)
              </p>
              <Link href="/workspace/account/money/cheques">Open Cheques →</Link>
            </AccountCard>
          )}
          {data.activeLoans && (
            <AccountCard>
              <small>ACTIVE LOANS</small>
              <h2><Money value={data.activeLoans.principal}/></h2>
              <p>
                {data.activeLoans.count} active loan{data.activeLoans.count === 1 ? "" : "s"}
              </p>
              <Link href="/workspace/account/money/loans">Manage Loans →</Link>
            </AccountCard>
          )}
        </section>
        {visible.inventory && (
          <AccountCard className="account-inventory-overview">
            <small>INVENTORY</small>
            <h2><Money value={data.stockValue}/></h2>
            <div className="account-breakdown-row">
              <span>
                Tracked products <strong>{data.itemCount}</strong>
              </span>
              <span>
                Low-stock warehouse positions{" "}
                <strong>{data.lowStockItems}</strong>
              </span>
            </div>
            <p>Positions with recorded movements in active warehouses.</p>
            {data.lowStockPreview.map((row) => (
              <p key={`${row.productId}:${row.warehouseId}`}>
                {row.name} · {row.warehouse}: {row.quantity.toString()}
              </p>
            ))}
            {links.lowStock && <Link href={links.lowStock}>Low Stock →</Link>}{" "}
            {links.items && <Link href={links.items}>See all items →</Link>}
            {!itemsEnabled && (
              <p>Items navigation is disabled in General Settings.</p>
            )}
          </AccountCard>
        )}
        {links.reports && (
          <AccountCard className="account-reports-overview">
            <small>MOST-USED REPORTS</small>
            <h2>Understand your business</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "8px 0" }}>
              <Link href="/workspace/account/reports/profit-loss">Profit &amp; Loss</Link>
              {" · "}
              {links.expenseReport && <><Link href={links.expenseReport}>Expenses</Link>{" · "}</>}
              <Link href={links.reports}>All Reports →</Link>
            </div>
          </AccountCard>
        )}
        {visible.expenses && (
          <AccountCard>
            <small>EXPENSE BREAKDOWN · CURRENT MONTH</small>
            <h2>Top categories</h2>
            {data.expenseBreakdown.length ? (
              data.expenseBreakdown.map((row) => (
                <div className="account-breakdown-row" key={row.categoryId}>
                  <span>{row.category}</span>
                  <strong><Money value={row.amount}/></strong>
                </div>
              ))
            ) : (
              <p>No posted expenses this month.</p>
            )}
            {links.expenseReport && (
              <Link href={links.expenseReport}>See expense report →</Link>
            )}
          </AccountCard>
        )}
        <AccountCard>
          <Link
            href={`?${new URLSearchParams({ ...(resolved.context.mode === "BRANCH" ? { branchId: resolved.context.branchId } : { scope: "all" }), view: query.view === "full" ? "summary" : "full" })}`}
          >
            {query.view === "full" ? "Hide" : "Show"} additional financial
            metrics
          </Link>
          {query.view === "full" && (
            <dl>
              <dt>Receivables</dt>
              <dd><Money value={data.receivables}/></dd>
              <dt>Vendor payables</dt>
              <dd><Money value={data.payables}/></dd>
              <dt>Financial-year profit</dt>
              <dd><Money value={data.profit}/></dd>
              {visible.sales && (
                <>
                  <dt>Financial-year sales</dt>
                  <dd><Money value={data.sales}/></dd>
                </>
              )}
              {visible.purchases && (
                <>
                  <dt>Financial-year purchases</dt>
                  <dd><Money value={data.purchases}/></dd>
                </>
              )}
              {visible.expenses && (
                <>
                  <dt>Financial-year expenses</dt>
                  <dd><Money value={data.expenses}/></dd>
                </>
              )}
              {visible.projects && (
                <>
                  <dt>Active projects</dt>
                  <dd>{data.projects}</dd>
                  <dt>Project value</dt>
                  <dd><Money value={data.projectValue}/></dd>
                </>
              )}
              {visible.inventory && (
                <>
                  <dt>Active warehouses</dt>
                  <dd>{data.warehouses}</dd>
                </>
              )}
            </dl>
          )}
        </AccountCard>
      </div>
      {resolved.context.mode === "COMPANY" &&
        (visible.sales || visible.expenses) && (
          <BranchOnly><AccountCard>
            <h2 data-branch-ui>Branch comparison</h2>
            <div className="account-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th data-branch-ui>Branch</th>
                    {visible.sales && <th>Sales</th>}
                    {visible.expenses && <th>Expenses</th>}
                    {visible.sales && visible.expenses && (
                      <th>Operating contribution</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.branchComparison.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      {visible.sales && <td><Money value={row.sales}/></td>}
                      {visible.expenses && <td><Money value={row.expenses}/></td>}
                      {visible.sales && visible.expenses && (
                        <td><Money value={row.operatingContribution}/></td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AccountCard></BranchOnly>
        )}
    </>
  );
}
