import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { AccountModule, Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { strongPasswordSchema } from "@/lib/auth/validation";
import { DEFAULT_LEDGER_ACCOUNTS } from "@/lib/accounting/default-accounts";
import {
  canUseWebLogin,
  resolveWorkspaceAccess,
} from "@/lib/auth/workspace-policy";
import {
  playReviewCompanies,
  playReviewEmail,
  playReviewAssignment,
} from "./play-review-demo-config";

const markerKind = "PLAY_REVIEW_PROVISIONED";
const markerKey = (slug: string) => `PLAY_REVIEW:v1:${slug}`;
const receiptSchema = z
  .object({
    version: z.literal(1),
    companyId: z.string().uuid(),
    slug: z.string(),
    edition: z.enum([
      "SALESPUNCH360",
      "SALESPUNCH360_ACCOUNT",
      "SALESPUNCH360_PLUS",
    ]),
    branchId: z.string().uuid(),
    subscriptionId: z.string().uuid(),
    users: z.array(
      z
        .object({
          id: z.string().uuid(),
          key: z.string(),
          email: z.string().email(),
        })
        .strict(),
    ),
  })
  .strict();
type Receipt = z.infer<typeof receiptSchema>;
const envelopeSchema = z
  .object({
    receipt: receiptSchema,
    signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
function signature(receipt: Receipt, secret: string) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(receiptSchema.parse(receipt)))
    .digest("hex");
}
function ownedReceipt(payload: unknown, secret: string): Receipt {
  const parsed = envelopeSchema.safeParse(payload);
  if (!parsed.success) throw new Error("PLAY_REVIEW_OWNERSHIP_INVALID");
  const expected = Buffer.from(signature(parsed.data.receipt, secret), "hex");
  if (!timingSafeEqual(expected, Buffer.from(parsed.data.signature, "hex")))
    throw new Error("PLAY_REVIEW_OWNERSHIP_INVALID");
  return parsed.data.receipt;
}

export type PlayReviewReport = {
  version: 1;
  generatedAt: string;
  createdCompanies: number;
  companies: {
    id: string;
    slug: string;
    name: string;
    edition: string;
    subscriptionValidUntil: string;
    users: {
      id: string;
      email: string;
      key: string;
      role: string;
      webAllowed: boolean;
      androidAllowed: true;
      workspaces: string[];
    }[];
  }[];
  environment: { PLAY_REVIEW_PRINCIPALS: string };
};

type Options = { password: string; ownershipSecret: string; now?: Date };
/** No provider calls, notifications or payment records. The signed, completed job is an ownership receipt, never queued work. */
export async function provisionPlayReviewDemos(
  client: PrismaClient,
  options: Options,
): Promise<PlayReviewReport> {
  if (!strongPasswordSchema.safeParse(options.password).success)
    throw new Error("PLAY_REVIEW_PASSWORD_INVALID");
  if (options.ownershipSecret.length < 32)
    throw new Error("PLAY_REVIEW_OWNERSHIP_SECRET_REQUIRED");
  const now = options.now ?? new Date(),
    end = new Date(now);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  const hashes: string[][] = [];
  for (const company of playReviewCompanies) {
    const entries: string[] = [];
    for (let roleIndex = 0; roleIndex < company.roles.length; roleIndex++)
      entries.push(await hashPassword(options.password));
    hashes.push(entries);
  }
  return client.$transaction(
    async (tx) => {
      // ReadCommitted gives a fresh snapshot after a competing provisioner releases this namespace lock.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('salespunch360:play-review:v1'))`;
      const report: PlayReviewReport = {
        version: 1,
        generatedAt: now.toISOString(),
        createdCompanies: 0,
        companies: [],
        environment: { PLAY_REVIEW_PRINCIPALS: "" },
      };
      for (const [index, config] of playReviewCompanies.entries()) {
        const hasSales = config.edition !== "SALESPUNCH360_ACCOUNT",
          hasAccounts = config.edition !== "SALESPUNCH360";
        const existing = await tx.company.findUnique({
          where: { slug: config.slug },
        });
        const marker = await tx.fieldJob.findUnique({
          where: { key: markerKey(config.slug) },
        });
        let receipt: Receipt;
        if (existing || marker) {
          if (
            !existing ||
            !marker ||
            marker.kind !== markerKind ||
            !marker.completedAt
          )
            throw new Error("PLAY_REVIEW_RESERVED_COMPANY_CONFLICT");
          receipt = ownedReceipt(marker.payload, options.ownershipSecret);
          if (
            marker.companyId !== existing.id ||
            receipt.companyId !== existing.id ||
            receipt.slug !== config.slug ||
            receipt.edition !== config.edition ||
            existing.productEdition !== config.edition
          )
            throw new Error("PLAY_REVIEW_RESERVED_COMPANY_CONFLICT");
          if (
            receipt.users.length !== config.roles.length ||
            new Set(receipt.users.map((user) => user.id)).size !==
              config.roles.length ||
            new Set(receipt.users.map((user) => user.key)).size !==
              config.roles.length
          )
            throw new Error("PLAY_REVIEW_OWNERSHIP_INVALID");
        } else {
          // A matching email in any other company is never adopted or overwritten.
          const collision = await tx.user.findFirst({
            where: {
              email: {
                in: config.roles.map((entry) => playReviewEmail(config, entry)),
              },
            },
            select: { id: true },
          });
          if (collision) throw new Error("PLAY_REVIEW_RESERVED_EMAIL_CONFLICT");
          const company = await tx.company.create({
            data: {
              slug: config.slug,
              name: config.name,
              productEdition: config.edition,
              subscriptionStatus: "ACTIVE",
              teamStructure: "MANAGERS_AND_SALES",
              enabledModules: hasSales
                ? [
                    "SALES_CRM",
                    "ATTENDANCE",
                    "GPS_TRACKING",
                    "FOLLOW_UP_TASKS",
                    "TARGETS",
                    "REPORTS",
                  ]
                : [],
              addressLine1: "100 Fictional Demo Street",
              country: "India",
              city: "Bengaluru",
              state: "Karnataka",
              postalCode: "560001",
              primaryContactName: "Play Review Demo Owner",
              primaryPhone: "+12025550100",
              contactEmail: playReviewEmail(config, config.roles[0]),
              description:
                "Isolated fictional Google Play review workspace. No real customer records.",
              accountSettings: hasAccounts
                ? {
                    create: {
                      baseCurrency: "INR",
                      businessType: "OTHER_MIXED",
                      enabledModules: Object.values(AccountModule),
                    },
                  }
                : undefined,
              ledgerAccounts: hasAccounts
                ? { create: DEFAULT_LEDGER_ACCOUNTS }
                : undefined,
            },
          });
          const branch = await tx.branch.create({
            data: {
              companyId: company.id,
              name: "Head Office",
              code: "HO",
              isPrimary: true,
            },
          });
          const subscription = await tx.companySubscription.create({
            data: {
              companyId: company.id,
              status: "ACTIVE",
              billingPeriod: "YEARLY",
              // The Accounts-only base admin slot satisfies the existing shared operational-write gate;
              // edition and access flags still deny every Sales workspace/permission.
              adminSeats: hasSales ? 5 : 1,
              managerSeats: hasSales ? 5 : 0,
              salesSeats: hasSales ? 10 : 0,
              accountPackages: hasAccounts ? 5 : 0,
              startsAt: now,
              endsAt: end,
            },
          });
          if (hasSales)
            await tx.$executeRaw`INSERT INTO telecaller_subscriptions (id,"companyId",status,"billingPeriod",seats,"startsAt","endsAt") VALUES (${randomUUID()}::uuid,${company.id}::uuid,'ACTIVE','YEARLY',2,${now},${end})`;
          const users = new Map<string, string>();
          const identities: Receipt["users"] = [];
          for (const [roleIndex, entry] of config.roles.entries()) {
            const assignment = playReviewAssignment(config, entry);
            const user = await tx.user.create({
              data: {
                companyId: company.id,
                name: entry.name,
                email: playReviewEmail(config, entry),
                passwordHash: hashes[index][roleIndex],
                ...assignment,
                phone: `+120255501${String(20 + index * 20 + roleIndex).padStart(2, "0")}`,
                emailVerifiedAt: now,
                legalAcceptedAt: now,
                termsVersionAccepted: "2026-09-18",
                privacyVersionAccepted: "2026-09-18",
              },
            });
            users.set(entry.key, user.id);
            identities.push({ id: user.id, key: entry.key, email: user.email });
          }
          const ownerId =
            users.get("primary-admin") ?? users.get("account-admin");
          if (!ownerId) throw new Error("PLAY_REVIEW_OWNER_MISSING");
          const employeeId = users.get("sales-employee"),
            managerId = users.get("sales-manager"),
            callerId = users.get("telecaller"),
            officeManagerId = users.get("office-manager");
          if (employeeId && managerId)
            await tx.user.update({
              where: { id: employeeId },
              data: { managerId },
            });
          if (callerId && officeManagerId)
            await tx.user.update({
              where: { id: callerId },
              data: { managerId: officeManagerId },
            });
          const customers = [];
          for (const [i, name] of [
            "Demo Retail Store",
            "Demo Office Supplies",
            "Demo Design Studio",
          ].entries())
            customers.push(
              await tx.customer.create({
                data: {
                  companyId: company.id,
                  branchId: branch.id,
                  name,
                  phone: `+1202555010${i + 1}`,
                  isAccountCustomer: hasAccounts,
                  assignedUserId: employeeId,
                  notes: "Fictional reviewer sample",
                },
              }),
            );
          if (hasSales && employeeId)
            for (const [i, customer] of customers.entries()) {
              const assignedUserId =
                i === 2 && callerId ? callerId : employeeId;
              const lead = await tx.lead.create({
                data: {
                  companyId: company.id,
                  branchId: branch.id,
                  customerId: customer.id,
                  assignedUserId,
                  createdByUserId: ownerId,
                  title: "Demo enquiry - " + customer.name,
                  contactName: customer.name,
                  phone: customer.phone,
                  estimatedValue: 15000 * (i + 1),
                },
              });
              await tx.followUpTask.create({
                data: {
                  companyId: company.id,
                  branchId: branch.id,
                  leadId: lead.id,
                  assignedUserId,
                  createdByUserId: ownerId,
                  dueDate: new Date(now.getTime() + 86400000),
                  notes: "Review sample enquiry",
                },
              });
            }
          if (hasAccounts) {
            const india = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Kolkata",
              year: "numeric",
              month: "numeric",
            }).formatToParts(now);
            const year = Number(
                india.find((part) => part.type === "year")!.value,
              ),
              month = Number(
                india.find((part) => part.type === "month")!.value,
              ),
              startYear = month >= 4 ? year : year - 1;
            await tx.financialYear.create({
              data: {
                companyId: company.id,
                name: `${startYear}-${String(startYear + 1).slice(-2)}`,
                startDate: new Date(Date.UTC(startYear, 3, 1)),
                endDate: new Date(Date.UTC(startYear + 1, 2, 31)),
                isCurrent: true,
              },
            });
            await tx.warehouse.create({
              data: {
                companyId: company.id,
                branchId: branch.id,
                name: "Demo Warehouse",
                code: "MAIN",
                isDefault: true,
              },
            });
            await tx.vendor.createMany({
              data: ["Demo Wholesale Supplier", "Demo Services Supplier"].map(
                (name) => ({ companyId: company.id, name }),
              ),
            });
            const unit = await tx.accountUnit.create({
              data: { companyId: company.id, name: "Piece", symbol: "pcs" },
            });
            await tx.accountProduct.createMany({
              data: [
                {
                  companyId: company.id,
                  unitId: unit.id,
                  name: "Demo Office Chair",
                  code: "DEMO-01",
                  salePrice: 4500,
                  costPrice: 3000,
                },
                {
                  companyId: company.id,
                  unitId: unit.id,
                  name: "Demo Desk",
                  code: "DEMO-02",
                  salePrice: 8500,
                  costPrice: 6000,
                },
              ],
            });
            await tx.project.create({
              data: {
                companyId: company.id,
                branchId: branch.id,
                customerId: customers[0].id,
                projectNumber: "DEMO-001",
                name: "Demo Office Setup",
                projectValue: 75000,
                createdById: ownerId,
                projectManagerId: users.get("project-manager"),
                status: "ACTIVE",
                startDate: now,
              },
            });
          }
          receipt = {
            version: 1,
            companyId: company.id,
            slug: config.slug,
            edition: config.edition,
            branchId: branch.id,
            subscriptionId: subscription.id,
            users: identities,
          };
          await tx.fieldJob.create({
            data: {
              companyId: company.id,
              key: markerKey(config.slug),
              kind: markerKind,
              completedAt: now,
              payload: {
                receipt,
                signature: signature(receipt, options.ownershipSecret),
              },
            },
          });
          report.createdCompanies++;
        }
        const company = await tx.company.findUniqueOrThrow({
          where: { id: receipt.companyId },
        });
        if (company.subscriptionStatus !== "ACTIVE")
          throw new Error("PLAY_REVIEW_COMPANY_INACTIVE");
        const term = await tx.companySubscription.findFirst({
          where: {
            id: receipt.subscriptionId,
            companyId: receipt.companyId,
            status: "ACTIVE",
            startsAt: { lte: now },
            endsAt: { gt: now },
          },
        });
        if (
          !term ||
          term.adminSeats < (hasSales ? 5 : 1) ||
          term.managerSeats < (hasSales ? 5 : 0) ||
          term.salesSeats < (hasSales ? 10 : 0) ||
          term.accountPackages < (hasAccounts ? 5 : 0)
        )
          throw new Error("PLAY_REVIEW_SUBSCRIPTION_INVALID");
        if (hasSales) {
          const callers = await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM telecaller_subscriptions WHERE "companyId"=${receipt.companyId}::uuid AND status='ACTIVE' AND seats>=2 AND "startsAt"<=${now} AND "endsAt">${now} LIMIT 1`;
          if (!callers.length)
            throw new Error("PLAY_REVIEW_TELECALLER_SUBSCRIPTION_INVALID");
        }
        const output: PlayReviewReport["companies"][number] = {
          id: company.id,
          slug: company.slug,
          name: company.name,
          edition: company.productEdition,
          subscriptionValidUntil: term.endsAt.toISOString(),
          users: [],
        };
        for (const entry of config.roles) {
          const identity = receipt.users.find((user) => user.key === entry.key);
          if (!identity || identity.email !== playReviewEmail(config, entry))
            throw new Error("PLAY_REVIEW_OWNERSHIP_INVALID");
          const user = await tx.user.findUnique({ where: { id: identity.id } });
          const assignment = playReviewAssignment(config, entry);
          if (
            !user ||
            user.companyId !== company.id ||
            user.email !== identity.email ||
            !user.isActive ||
            !user.emailVerifiedAt ||
            !user.legalAcceptedAt ||
            Object.entries(assignment).some(
              ([key, value]) => user[key as keyof typeof user] !== value,
            ) ||
            !(await verifyPassword(user.passwordHash, options.password))
          )
            throw new Error("PLAY_REVIEW_USER_STATE_MISMATCH");
          const access = resolveWorkspaceAccess(user, company.productEdition);
          if (!access.defaultWorkspace)
            throw new Error("PLAY_REVIEW_WORKSPACE_INVALID");
          output.users.push({
            id: user.id,
            email: user.email,
            key: entry.key,
            role: entry.name,
            webAllowed: canUseWebLogin(user),
            androidAllowed: true,
            workspaces: [
              access.canAccessSales ? "SALES" : "",
              access.canAccessAccount ? "ACCOUNT" : "",
            ].filter(Boolean),
          });
        }
        report.companies.push(output);
      }
      report.environment.PLAY_REVIEW_PRINCIPALS = report.companies
        .flatMap((company) =>
          company.users.map((user) => `${company.id}:${user.id}`),
        )
        .join(",");
      return report;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 120000,
      maxWait: 120000,
    },
  );
}
