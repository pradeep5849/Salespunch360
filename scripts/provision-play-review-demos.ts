import { Prisma, AccountModule, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { strongPasswordSchema } from "@/lib/auth/validation";
import { DEFAULT_LEDGER_ACCOUNTS } from "@/lib/accounting/default-accounts";
import { playReviewCompanies } from "./play-review-demo-config";

async function main() {
  if (process.env.PLAY_REVIEW_PROVISION !== "true" || !process.env.DATABASE_URL) {
    throw new Error("Explicit provisioning approval and database configuration required.");
  }
  const password = strongPasswordSchema.parse(process.env.PLAY_REVIEW_PASSWORD);
  const now = new Date();
  const end = new Date(now);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  const hashes = await Promise.all(playReviewCompanies.map(company =>
    Promise.all(company.roles.map(() => hashPassword(password)))));
  await db.$transaction(async tx => {
    for (const [index, config] of playReviewCompanies.entries()) {
      const existing = await tx.company.findUnique({ where: { slug: config.slug } });
      if (existing) throw new Error("Demo slug already exists; refusing to overwrite.");
      const hasSales = config.edition !== "SALESPUNCH360_ACCOUNT";
      const hasAccounts = config.edition !== "SALESPUNCH360";
      const company = await tx.company.create({ data: {
        slug: config.slug, name: config.name, productEdition: config.edition,
        subscriptionStatus: "ACTIVE", teamStructure: "MANAGERS_AND_SALES",
        enabledModules: hasSales ? ["SALES_CRM", "ATTENDANCE", "GPS_TRACKING", "FOLLOW_UP_TASKS", "TARGETS", "REPORTS"] : [],
        country: "India", city: "Bengaluru", state: "Karnataka",
        accountSettings: hasAccounts ? { create: { baseCurrency: "INR", businessType: "OTHER_MIXED", enabledModules: Object.values(AccountModule) } } : undefined,
        ledgerAccounts: hasAccounts ? { create: DEFAULT_LEDGER_ACCOUNTS } : undefined,
      } });
      await tx.branch.create({ data: { companyId: company.id, name: "Head Office", code: "HO", isPrimary: true } });
      await tx.companySubscription.create({ data: {
        companyId: company.id, status: "ACTIVE", billingPeriod: "YEARLY",
        adminSeats: hasSales ? 5 : 0, managerSeats: hasSales ? 5 : 0,
        salesSeats: hasSales ? 10 : 0, accountPackages: hasAccounts ? 5 : 0,
        startsAt: now, endsAt: end,
      } });
      for (const [roleIndex, entry] of config.roles.entries()) {
        const owner = entry.salesRole === "PRIMARY_ADMIN" || (!hasSales && entry.accountRole === "ACCOUNT_ADMIN");
        const role: Role = owner ? "COMPANY_ADMIN" : entry.salesRole === "ADMIN" ? "FIELD_ADMIN" : entry.salesRole === "MANAGER" ? "MANAGER" : entry.salesRole === "SALES" ? "SALES" : "ACCOUNT_USER";
        await tx.user.create({ data: {
          companyId: company.id, name: entry.name,
          email: config.slug + "." + entry.key + "@example.invalid",
          passwordHash: hashes[index][roleIndex], role,
          salesRole: owner ? "PRIMARY_ADMIN" : entry.salesRole,
          accountRole: owner && hasAccounts ? "ACCOUNT_ADMIN" : entry.accountRole,
          salesAccessActive: hasSales && !!entry.salesRole,
          accountAccessActive: hasAccounts && (owner || !!entry.accountRole),
          managerType: entry.managerType, designation: entry.designation,
          emailVerifiedAt: now,
        } });
      }
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
  console.log("Demo company records created. Reviewer authentication requires separate validation.");
}

main().catch(() => {
  console.error("Demo provisioning failed; no partial transaction committed.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
