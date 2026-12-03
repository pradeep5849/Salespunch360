import { randomUUID } from "node:crypto";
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
      const branch = await tx.branch.create({ data: { companyId: company.id, name: "Head Office", code: "HO", isPrimary: true } });
      await tx.companySubscription.create({ data: {
        companyId: company.id, status: "ACTIVE", billingPeriod: "YEARLY",
        adminSeats: hasSales ? 5 : 0, managerSeats: hasSales ? 5 : 0,
        salesSeats: hasSales ? 10 : 0, accountPackages: hasAccounts ? 5 : 0,
        startsAt: now, endsAt: end,
      } });
      if (hasSales) {
        await tx.$executeRaw`INSERT INTO telecaller_subscriptions (id,"companyId",status,"billingPeriod",seats,"startsAt","endsAt") VALUES (${randomUUID()}::uuid,${company.id}::uuid,'ACTIVE','YEARLY',2,${now},${end})`;
      }
      const users = new Map<string, string>();
      for (const [roleIndex, entry] of config.roles.entries()) {
        const owner = entry.salesRole === "PRIMARY_ADMIN" || (!hasSales && entry.accountRole === "ACCOUNT_ADMIN");
        const role: Role = owner ? "COMPANY_ADMIN" : entry.salesRole === "ADMIN" ? "FIELD_ADMIN" : entry.salesRole === "MANAGER" ? "MANAGER" : entry.salesRole === "SALES" ? "SALES" : "ACCOUNT_USER";
        const user = await tx.user.create({ data: {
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
        users.set(entry.key, user.id);
      }
      const companyId = company.id, branchId = branch.id;
      const ownerId = users.get("primary-admin") ?? users.get("account-admin");
      if (!ownerId) throw new Error("Missing demo owner");
      const employeeId = users.get("sales-employee");
      const managerId = users.get("sales-manager");
      if (employeeId && managerId) await tx.user.update({where:{id:employeeId},data:{managerId}});
      const customers = [];
      for (const name of ["Demo Retail Store", "Demo Office Supplies", "Demo Design Studio"]) {
        customers.push(await tx.customer.create({data:{companyId,branchId,name,isAccountCustomer:hasAccounts,assignedUserId:employeeId,notes:"Fictional reviewer sample"}}));
      }
      if (hasSales && employeeId) {
        for (const [i, customer] of customers.entries()) {
          const lead = await tx.lead.create({data:{companyId,branchId,customerId:customer.id,assignedUserId:employeeId,createdByUserId:ownerId,title:"Demo enquiry - "+customer.name,estimatedValue:15000*(i+1)}});
          await tx.followUpTask.create({data:{companyId,branchId,leadId:lead.id,assignedUserId:employeeId,createdByUserId:ownerId,dueDate:now,notes:"Review sample enquiry"}});
        }
      }
      if (hasAccounts) {
        await tx.vendor.createMany({data:["Demo Wholesale Supplier","Demo Services Supplier"].map(name=>({companyId,name}))});
        const unit = await tx.accountUnit.create({data:{companyId,name:"Piece",symbol:"pcs"}});
        await tx.accountProduct.createMany({data:[{companyId,unitId:unit.id,name:"Demo Office Chair",code:"DEMO-01",salePrice:4500,costPrice:3000},{companyId,unitId:unit.id,name:"Demo Desk",code:"DEMO-02",salePrice:8500,costPrice:6000}]});
        await tx.project.create({data:{companyId,branchId,customerId:customers[0].id,projectNumber:"DEMO-001",name:"Demo Office Setup",projectValue:75000,createdById:ownerId,projectManagerId:users.get("project-manager")}});
      }
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
  console.log("Demo company records created. Reviewer authentication requires separate validation.");
}

main().catch(() => {
  console.error("Demo provisioning failed; no partial transaction committed.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
