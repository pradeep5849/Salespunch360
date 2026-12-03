import type { ProductEdition, SalesRole, AccountRole, ManagerType } from "@prisma/client";

type DemoRole = {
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
  { key: "sales-manager", name: "Sales Manager", salesRole: "MANAGER", managerType: "FIELD_MANAGER" },
  { key: "office-manager", name: "Office Manager", salesRole: "MANAGER", managerType: "MANAGER_ONLY" },
  { key: "sales-employee", name: "Sales Employee", salesRole: "SALES" },
  { key: "telecaller", name: "Telecaller", salesRole: "SALES", designation: "Telecaller" },
];

const accounts: readonly DemoRole[] = [
  { key: "account-admin", name: "Account Admin", accountRole: "ACCOUNT_ADMIN" },
  { key: "accountant", name: "Accountant", accountRole: "ACCOUNTANT" },
  { key: "project-manager", name: "Project Manager", accountRole: "PROJECT_MANAGER" },
  { key: "data-entry", name: "Data Entry", accountRole: "DATA_ENTRY" },
];

export const playReviewCompanies: readonly {
  slug: string;
  name: string;
  edition: ProductEdition;
  roles: readonly DemoRole[];
}[] = [
  { slug: "play-review-sales", name: "SalesPunch360 Sales Demo", edition: "SALESPUNCH360", roles: sales },
  { slug: "play-review-accounts", name: "SalesPunch360 Accounts Demo", edition: "SALESPUNCH360_ACCOUNT", roles: accounts },
  { slug: "play-review-plus", name: "SalesPunch360 Plus Demo", edition: "SALESPUNCH360_PLUS", roles: [...sales, ...accounts] },
];
