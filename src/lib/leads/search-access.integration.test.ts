import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
const slot = vi.hoisted(() => ({
  actor: null as unknown as Parameters<typeof listLeadsForActor>[0] & {
    role?: string;
    branchAccessScope?: "ALL_BRANCHES" | "SELECTED_BRANCHES";
    branchIds?: string[];
    authorizedWorkspaces?: string[];
    productEdition?: string;
  },
}));
const url = process.env.ACCOUNT_CHECKPOINT_DATABASE_URL;
if (
  url &&
  (!["127.0.0.1", "localhost"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_ci"))
)
  throw new Error("ISOLATED_SCOPE_FIX_DB_REQUIRED");
const client = new PrismaClient({
  datasources: {
    db: { url: url ?? "postgresql://test:test@127.0.0.1:55432/scope_ci" },
  },
});
vi.mock("@/lib/db", () => ({
  db: new Proxy({}, { get: (_, key) => client[key as keyof PrismaClient] }),
}));
vi.mock("@/lib/auth/session", () => ({
  getAuthenticatedUser: async () => slot.actor,
}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("UNEXPECTED_REDIRECT");
  },
}));
import {
  listLeadsForActor,
  getLeadForActor,
  leadStageCounts,
} from "@/lib/leads/service";
import { mobileLeads } from "@/lib/mobile/leads";
import { listTelecallingLeads } from "@/lib/telecalling/service";
const companyId = randomUUID(),
  branchId = randomUUID(),
  managerId = randomUUID(),
  otherManagerId = randomUUID(),
  salesId = randomUUID(),
  otherSalesId = randomUUID(),
  ownLead = randomUUID(),
  teamLead = randomUUID(),
  otherLead = randomUUID(),
  needle = "ScopeNeedle-" + randomUUID().slice(0, 8);
describe.skipIf(!url)("lead search access regression", () => {
  beforeAll(async () => {
    await client.company.create({
      data: {
        id: companyId,
        name: "Synthetic lead scope audit",
        slug: "lead-scope-audit-" + companyId,
        productEdition: "SALESPUNCH360",
      },
    });
    await client.branch.create({
      data: {
        id: branchId,
        companyId,
        name: "Synthetic location",
        code: "LEAD",
        isPrimary: true,
      },
    });
    for (const id of [managerId, otherManagerId])
      await client.user.create({
        data: {
          id,
          companyId,
          name: "Synthetic Manager",
          email: id + "@example.invalid",
          passwordHash: "fixture-only",
          role: "MANAGER",
          salesRole: "MANAGER",
          managerType: "FIELD_MANAGER",
          salesAccessActive: true,
        },
      });
    for (const [id, owner] of [
      [salesId, managerId],
      [otherSalesId, otherManagerId],
    ])
      await client.user.create({
        data: {
          id,
          companyId,
          name: "Synthetic Sales",
          email: id + "@example.invalid",
          passwordHash: "fixture-only",
          role: "SALES",
          salesRole: "SALES",
          salesAccessActive: true,
          managerId: owner,
        },
      });
    for (const [id, assignedUserId, phone] of [
      [ownLead, managerId, "9000000001"],
      [teamLead, salesId, "9000000002"],
      [otherLead, otherSalesId, "9000000003"],
    ])
      await client.lead.create({
        data: {
          id,
          companyId,
          branchId,
          assignedUserId,
          createdByUserId: managerId,
          title: needle,
          contactName: "Synthetic contact",
          phone,
        },
      });
    slot.actor = {
      ...(await client.user.findUniqueOrThrow({ where: { id: managerId } })),
      companyId,
      salesRole: "MANAGER",
      branchAccessScope: "ALL_BRANCHES",
      branchIds: [branchId],
      authorizedWorkspaces: ["SALES"],
      productEdition: "SALESPUNCH360",
    };
  });
  it("no-search Field Manager list and detail enforce own/team restrictions in real SQL", async () => {
    expect(
      (await listLeadsForActor(slot.actor, {})).map((x) => x.id).sort(),
    ).toEqual([ownLead, teamLead].sort());
    expect(await getLeadForActor(slot.actor, otherLead)).toBeNull();
  });
  it("Web search retains both own and team scope", async () => {
    const rows = await listLeadsForActor(slot.actor, { q: needle });
    expect(rows.map((x) => x.id).sort()).toEqual([ownLead, teamLead].sort());
  });
  it("Android API lead producer retains own and team scope while searching", async () => {
    const result = (await mobileLeads(slot.actor, { q: needle }, true)) as {
      leads: Array<{ id: string }>;
    };
    expect(result.leads.map((x) => x.id).sort()).toEqual(
      [ownLead, teamLead].sort(),
    );
  });
  it("explicit selected teammate retains scalar scope even during search", async () => {
    expect(
      (
        await listLeadsForActor(slot.actor, {
          q: needle,
          assignedUserId: salesId,
        })
      ).map((x) => x.id),
    ).toEqual([teamLead]);
  });
  it("telecalling search retains Manager team scope", async () => {
    expect(
      (await listTelecallingLeads(needle)).map((x) => x.id).sort(),
    ).toEqual([ownLead, teamLead].sort());
  });
  it("stage counts use the same search and visibility intersection", async () => {
    expect(await leadStageCounts(undefined, needle)).toEqual({ NEW: 2 });
  });
  it("Manager-only, Sales and administrator retain their distinct search visibility", async () => {
    const original = slot.actor;
    try {
      slot.actor = { ...original, managerType: "MANAGER_ONLY" };
      expect(
        (await listLeadsForActor(slot.actor, { q: needle })).map((x) => x.id),
      ).toEqual([teamLead]);
      slot.actor = {
        ...original,
        id: salesId,
        salesRole: "SALES",
        role: "SALES",
      };
      expect(
        (await listLeadsForActor(slot.actor, { q: needle })).map((x) => x.id),
      ).toEqual([teamLead]);
      slot.actor = { ...original, salesRole: "ADMIN", role: "ADMIN" };
      expect(
        (await listLeadsForActor(slot.actor, { q: needle }))
          .map((x) => x.id)
          .sort(),
      ).toEqual([ownLead, teamLead, otherLead].sort());
    } finally {
      slot.actor = original;
    }
  });
  it("unmatched searches return neither rows nor stage counts", async () => {
    expect(await listLeadsForActor(slot.actor, { q: randomUUID() })).toEqual(
      [],
    );
    expect(await leadStageCounts(undefined, randomUUID())).toEqual({});
  });
  afterAll(async () => {
    await client.lead.deleteMany({ where: { companyId } });
    await client.user.deleteMany({ where: { companyId } });
    await client.branch.deleteMany({ where: { companyId } });
    await client.company.deleteMany({ where: { id: companyId } });
    await client.$disconnect();
  });
});
