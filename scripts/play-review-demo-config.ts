import type {
  ProductEdition,
  SalesRole,
  AccountRole,
  ManagerType,
  Role,
} from "@prisma/client";

export type DemoRole = {
  key: string;
  name: string;
  salesRole?: SalesRole;
  accountRole?: AccountRole;
  managerType?: ManagerType;
  designation?: string;
};

const sales: readonly DemoRole[] = [
  { key: "primary-admin", name: "Primary Admin", salesRole: "PRIMARY_ADMIN" },
  { key: "additional-admin", name: "Additional Admin", salesRole: "ADMIN" },
  {
    key: "sales-manager",
    name: "Sales Manager",
    salesRole: "MANAGER",
    managerType: "FIELD_MANAGER",
  },
  {
    key: "office-manager",
    name: "Office Manager",
    salesRole: "MANAGER",
    managerType: "MANAGER_ONLY",
  },
  { key: "sales-employee", name: "Sales Employee", salesRole: "SALES" },
  {
    key: "telecaller",
    name: "Telecaller",
    salesRole: "SALES",
    designation: "Telecaller",
  },
];

const accounts: readonly DemoRole[] = [
  { key: "account-admin", name: "Account Admin", accountRole: "ACCOUNT_ADMIN" },
  { key: "accountant", name: "Accountant", accountRole: "ACCOUNTANT" },
  {
    key: "project-manager",
    name: "Project Manager",
    accountRole: "PROJECT_MANAGER",
  },
  { key: "data-entry", name: "Data Entry", accountRole: "DATA_ENTRY" },
];

export const playReviewCompanies: readonly {
  slug: string;
  name: string;
  edition: ProductEdition;
  roles: readonly DemoRole[];
}[] = [
  {
    slug: "play-review-sales",
    name: "SalesPunch360 Sales Demo",
    edition: "SALESPUNCH360",
    roles: sales,
  },
  {
    slug: "play-review-accounts",
    name: "SalesPunch360 Accounts Demo",
    edition: "SALESPUNCH360_ACCOUNT",
    roles: accounts,
  },
  {
    slug: "play-review-plus",
    name: "SalesPunch360 Plus Demo",
    edition: "SALESPUNCH360_PLUS",
    roles: [...sales, ...accounts],
  },
];

export function playReviewEmail(
  company: (typeof playReviewCompanies)[number],
  role: DemoRole,
) {
  return `${company.slug}.${role.key}@example.invalid`;
}

export function playReviewAssignment(
  company: (typeof playReviewCompanies)[number],
  entry: DemoRole,
) {
  const hasSales = company.edition !== "SALESPUNCH360_ACCOUNT",
    hasAccounts = company.edition !== "SALESPUNCH360";
  const owner =
    entry.salesRole === "PRIMARY_ADMIN" ||
    (!hasSales && entry.accountRole === "ACCOUNT_ADMIN");
  const role: Role = owner
    ? "COMPANY_ADMIN"
    : entry.salesRole === "ADMIN"
      ? "FIELD_ADMIN"
      : entry.salesRole === "MANAGER"
        ? "MANAGER"
        : entry.salesRole === "SALES"
          ? "SALES"
          : "ACCOUNT_USER";
  return {
    role,
    salesRole: owner ? ("PRIMARY_ADMIN" as const) : (entry.salesRole ?? null),
    accountRole:
      owner && hasAccounts
        ? ("ACCOUNT_ADMIN" as const)
        : (entry.accountRole ?? null),
    salesAccessActive:
      hasSales && !!entry.salesRole && entry.designation !== "Telecaller",
    accountAccessActive: hasAccounts && (owner || !!entry.accountRole),
    managerType: entry.managerType ?? null,
    designation: entry.designation ?? null,
  };
}
