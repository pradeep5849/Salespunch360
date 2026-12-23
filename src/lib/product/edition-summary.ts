export type ProductEditionKey =
  | "SALESPUNCH360"
  | "SALESPUNCH360_ACCOUNT"
  | "SALESPUNCH360_PLUS";

export interface EditionSummary {
  value: ProductEditionKey;
  title: string;
  subtitle: string;
  badge: string;
  summary: string;
  features: readonly string[];
}

/**
 * Product edition feature summaries derived directly from
 * src/app/(marketing)/pricing/page.tsx.
 */
export const EDITION_SUMMARIES: Record<ProductEditionKey, EditionSummary> = {
  SALESPUNCH360: {
    value: "SALESPUNCH360",
    title: "SalesPunch360",
    subtitle: "Field Sales & CRM",
    badge: "Role-based seats",
    summary: "Built for field sales teams with flexible Monthly, 6-Month, or Yearly seat plans.",
    features: [
      "Primary Admin included",
      "Additional Admin, Manager & Sales seats",
      "Leads, follow-ups, visits & team attendance",
      "Free trial — no credit card required",
    ],
  },
  SALESPUNCH360_ACCOUNT: {
    value: "SALESPUNCH360_ACCOUNT",
    title: "SalesPunch360 Account",
    subtitle: "Account & Business Management",
    badge: "Fixed yearly package",
    summary: "Complete accounting and business management package billed yearly.",
    features: [
      "1 Account Admin, 1 Accountant, 1 Project Manager & 1 Data Entry",
      "Sales, purchases, GST, inventory, expenses & cash/bank",
      "Add another complete package anytime as you grow",
      "Free trial — no credit card required",
    ],
  },
  SALESPUNCH360_PLUS: {
    value: "SALESPUNCH360_PLUS",
    title: "SalesPunch360 Plus",
    subtitle: "Field Sales + Account Management",
    badge: "No separate surcharge",
    summary: "Combines the Sales seats your field team needs with complete Account package capacity.",
    features: [
      "All Field Sales & CRM seats + full Account package",
      "Single unified workspace & subscription",
      "Switch smoothly between Sales and Account modules",
      "Free trial — no credit card required",
    ],
  },
};

export const EDITION_OPTIONS: readonly EditionSummary[] = [
  EDITION_SUMMARIES.SALESPUNCH360,
  EDITION_SUMMARIES.SALESPUNCH360_ACCOUNT,
  EDITION_SUMMARIES.SALESPUNCH360_PLUS,
];
