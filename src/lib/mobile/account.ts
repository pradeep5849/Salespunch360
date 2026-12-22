import {transactionLauncherForRole} from "@/lib/account/transaction-launcher";
import { pendingExpenseAlertsForActor } from "@/lib/account/expense-alerts";
import type { ProjectActor } from "@/lib/account/projects";
import { resolveDisplayPreferences } from "@/lib/account/display-preferences";
import { dashboardLinks } from "@/lib/account/dashboard-links";
import type { AccountModule } from "@prisma/client";
import { db } from "@/lib/db";
import { accountBranchDashboard } from "@/lib/account/branch-dashboard";
import { dashboardCardVisibility } from "@/lib/account/dashboard-policy";
import { enabledModulesForCompany } from "@/lib/account/modules";
import {
  buildAccountNavigation,
  rolePermissionSummary,
} from "@/lib/account/navigation";
import { resolveAccountBranchContext } from "@/lib/account/branch-context";
import { effectiveEntitlement } from "@/lib/billing/entitlement";
import { canUsePermission } from "@/lib/auth/permissions";
import { accountMobileHomeData } from "@/lib/account/mobile-home";
import type { MobileAppPrincipal } from "./auth";

function accountActor(user: MobileAppPrincipal) {
  if (!user.authorizedWorkspaces.includes("ACCOUNT") || !user.accountRole)
    throw new Error("MOBILE_FORBIDDEN");
  return {
    id: user.id,
    name: user.name,
    companyId: user.companyId,
    role: user.role,
    isActive: true,
    salesRole: user.salesRole,
    accountRole: user.accountRole,
    salesAccessActive: user.authorizedWorkspaces.includes("SALES"),
    accountAccessActive: true,
    managerType: user.managerType,
    branchAccessScope: user.branchAccessScope,
    branchIds: user.branchIds,
  };
}

const decimalText = (value: { toString(): string }) => value.toString();

export async function mobileAccountBootstrap(
  user: MobileAppPrincipal,
  requested?: { branchId?: string | null; scope?: string | null },
) {
  const actor = accountActor(user);
  const [company, modules, branch, entitlement, settings] = await Promise.all([
    db.company.findUniqueOrThrow({
      where: { id: actor.companyId },
      select: { name: true, productEdition: true },
    }),
    enabledModulesForCompany(actor.companyId),
    resolveAccountBranchContext(actor, requested),
    effectiveEntitlement(actor.companyId),
    db.accountSettings.findUnique({
      where: { companyId: actor.companyId },
      select: {
        itemSettings: true,
        appLanguage: true,
        baseCurrency: true,
        displayDecimalPlaces: true,
        dateFormat: true,
      },
    }),
  ]);
  const pendingExpenseApprovals = (
    await pendingExpenseAlertsForActor(
      actor as ProjectActor,
      branch.context.mode === "COMPANY"
        ? { scope: "all" }
        : { branchId: branch.context.branchId },
      true,
    )
  ).total;
  return {
    user: { id: actor.id, name: actor.name, accountRole: actor.accountRole },
    company: { name: company.name },
    productEdition: company.productEdition,
    enabledModules: modules,
    itemSettings: settings?.itemSettings ?? {},
    displayPreferences: resolveDisplayPreferences(settings),
    effectivePermissions: rolePermissionSummary(actor.accountRole),
    transactionLauncher:transactionLauncherForRole(actor.accountRole,modules,branch.context.mode==="BRANCH"?branch.context.branchId:undefined),
    canSwitchWorkspace: user.authorizedWorkspaces.includes("SALES"),
    branch: branch.context,
    availableBranches: branch.branches,
    canConsolidate: branch.canConsolidate,
    entitlement: {
      state: entitlement.state,
      operationalWritesAllowed: entitlement.operationalWritesAllowed,
    },
    notifications: { pendingExpenseApprovals },
    navigation: buildAccountNavigation(
      actor,
      company.productEdition,
      modules,
      (settings?.itemSettings as { enabled?: boolean } | null)?.enabled !==
        false,
    ).map((group) => ({
      label: group.label,
      items: group.items,
      children: group.children?.map((child) => ({
        label: child.label,
        items: child.items,
      })),
    })),
  };
}

export async function mobileAccountDashboard(
  user: MobileAppPrincipal,
  requested?: { branchId?: string | null; scope?: string | null },
) {
  const actor = accountActor(user);
  if (!canUsePermission(actor, user.productEdition, "ACCOUNT_DASHBOARD"))
    throw new Error("MOBILE_FORBIDDEN");
  const branch = await resolveAccountBranchContext(actor, requested);
  const now = new Date();
  const year = await db.financialYear.findFirst({
    where: { companyId: actor.companyId, status: "OPEN" },
    orderBy: { startDate: "desc" },
    select: { name: true, startDate: true },
  });
  const from =
    year?.startDate ??
    new Date(
      Date.UTC(now.getUTCFullYear() - (now.getUTCMonth() < 3 ? 1 : 0), 3, 1),
    );
  const data = await accountBranchDashboard(actor, branch.context, from, now);
  if (data.projectOnly)
    return {
      title:
        branch.context.mode === "COMPANY"
          ? "Company Consolidated Dashboard"
          : `${branch.context.branchName} Dashboard`,
      period: year?.name ?? from.toISOString().slice(0, 10),
      projectOnly: true,
      metrics: [
        {
          key: "projects",
          label: "Assigned projects",
          value: String(data.projects),
          kind: "COUNT",
        },
        {
          key: "projectValue",
          label: "Project value",
          value: decimalText(data.projectValue),
          kind: "MONEY",
        },
      ],
      branchComparison: [],
    };
  const modules = data.modules;
  const visible = dashboardCardVisibility(modules as AccountModule[]);
  const links = dashboardLinks(
    actor.accountRole,
    modules,
    data.itemsEnabled,
    branch.context,
    from,
    now,
  );
  const metrics = [
    ...(visible.sales
      ? [
          ["sales", "Tax-exclusive Sales Revenue", data.sales, "MONEY"],
          ["receivables", "Receivables", data.receivables, "MONEY"],
        ]
      : []),
    ...(visible.purchases
      ? [
          ["purchases", "Tax-exclusive Purchases", data.purchases, "MONEY"],
          ["payables", "Vendor Payables", data.payables, "MONEY"],
        ]
      : []),
    ["cashBank", "Cash / Bank", data.cashBank, "MONEY"],
    ["cash", "Cash in hand", data.cash, "MONEY"],
    ["bank", "Bank", data.bank, "MONEY"],
    ["profit", "Profit (A14 ledger)", data.profit, "MONEY"],
    ...(visible.expenses
      ? [["expenses", "Posted Expenses", data.expenses, "MONEY"]]
      : []),
    ...(visible.projects
      ? [
          ["projects", "Active Projects", data.projects, "COUNT"],
          ["projectValue", "Project Value", data.projectValue, "MONEY"],
        ]
      : []),
    ...(visible.inventory
      ? [
          ["stockValue", "Inventory Value", data.stockValue, "MONEY"],
          ["warehouses", "Warehouses", data.warehouses, "COUNT"],
        ]
      : []),
  ] as const;
  return {
    title:
      branch.context.mode === "COMPANY"
        ? "Company Consolidated Dashboard"
        : `${branch.context.branchName} Dashboard`,
    period: year?.name ?? from.toISOString().slice(0, 10),
    projectOnly: false,
    metrics: metrics.map(([key, label, value, kind]) => ({
      key,
      label,
      value: typeof value === "number" ? String(value) : decimalText(value),
      kind,
    })),
    visibility: visible,
    links,
    lowStockPreview: data.lowStockPreview.map((row) => ({
      ...row,
      quantity: row.quantity.toString(),
    })),
    currentMonthSales: decimalText(data.currentMonthSales),
    previousMonthSales: decimalText(data.previousMonthSales),
    currentMonthExpenses: decimalText(data.currentMonthExpenses),
    salesGrowthPercent: data.salesGrowthPercent?.toString() ?? null,
    salesTrend: data.salesTrend.map((point) => ({
      month: point.month,
      total: decimalText(point.total),
    })),
    itemCount: data.itemCount,
    lowStockItems: data.lowStockItems,
    expenseBreakdown: data.expenseBreakdown.map((row) => ({
      category: row.category,
      amount: decimalText(row.amount),
    })),
    branchComparison: data.branchComparison.map((row) => ({
      id: row.id,
      name: row.name,
      sales: decimalText(row.sales),
      expenses: decimalText(row.expenses),
      operatingContribution: decimalText(row.operatingContribution),
    })),
    openCheques: {
      receivedCount: data.openCheques.receivedCount,
      receivedAmount: decimalText(data.openCheques.receivedAmount),
      issuedCount: data.openCheques.issuedCount,
      issuedAmount: decimalText(data.openCheques.issuedAmount),
    },
    activeLoans: {
      count: data.activeLoans.count,
      principal: decimalText(data.activeLoans.principal),
    },
  };
}

export async function mobileAccountHome(
  user: MobileAppPrincipal,
  input: {
    branchId?: string | null;
    scope?: string | null;
    q?: string;
    types?: string[];
    includeNonCommercial?: boolean;
  },
) {
  const actor = accountActor(user);
  if (!canUsePermission(actor, user.productEdition, "ACCOUNT_LEDGER_VIEW"))
    throw new Error("MOBILE_FORBIDDEN");
  const branch = await resolveAccountBranchContext(actor, input);
  const settings=await db.accountSettings.findUnique({where:{companyId:actor.companyId},select:{transactionDefaults:true}});
  const defaults=settings?.transactionDefaults as {transactionPreferences?:{shareAs?:unknown}}|null;
  const rawShareAs=defaults?.transactionPreferences?.shareAs;
  const shareAs=rawShareAs==="PDF"?"PDF":rawShareAs==="IMAGE"?"IMAGE":"ASK";
  return {...await accountMobileHomeData(actor, branch.context, input),shareAs};
}
