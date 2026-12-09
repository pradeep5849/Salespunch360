import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  lead: vi.fn(),
  transaction: vi.fn(),
  notify: vi.fn(),
  lock: vi.fn(),
  actor: {
    id: "11111111-1111-4111-8111-111111111111",
    companyId: "22222222-2222-4222-8222-222222222222",
    salesRole: "SALES",
    designation: "Telecaller",
  },
  tx: {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({
  db: {
    lead: { findFirst: m.lead },
    $transaction: m.transaction,
  },
}));
vi.mock("@/lib/auth/authorization", () => ({
  requireSalesWorkspace: vi.fn(async () => m.actor),
  requireSalesWorkspaceForMutation: vi.fn(async () => m.actor),
}));
vi.mock("@/lib/billing/telecaller", () => ({ assertActiveTelecallerEntitlement: vi.fn() }));
vi.mock("@/lib/billing/entitlement", () => ({ effectiveEntitlement: vi.fn(async () => ({ operationalWritesAllowed: true })) }));
vi.mock("@/lib/follow-up-tasks/telecaller-assignment", () => ({
  completeAssignedTelecallerCallInTx: vi.fn(),
  listAssignedTelecallerCallsForActor: vi.fn(async () => []),
}));
vi.mock("@/lib/telecalling/callback-task", () => ({
  lockCallbackLead: m.lock,
  reconcileCallbackTasksInTx: vi.fn(),
}));
vi.mock("@/lib/sales-notifications/service", () => ({ createSalesNotification: m.notify }));

import { recordLeadCall } from "./service";
import { mobileRecordLeadCall } from "@/lib/mobile/telecalling";

const leadId = "33333333-3333-4333-8333-333333333333";
const salesOwnerId = "44444444-4444-4444-8444-444444444444";
const outcomes = ["INTERESTED", "WANTS_VISIT", "WANTS_QUOTATION"] as const;
const callers = [
  ["web", (result: string) => recordLeadCall({ leadId, result })],
  ["Android API", (result: string) => mobileRecordLeadCall(m.actor as never, { leadId, result })],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  m.lead.mockResolvedValue({
    id: leadId,
    companyId: m.actor.companyId,
    title: "Lead title",
    phone: "9000000000",
    stage: "NEW",
    assignedUserId: salesOwnerId,
    assignedUser: { id: salesOwnerId, name: "Sales owner", designation: null },
  });
  m.lock.mockResolvedValue(salesOwnerId);
  m.tx.$queryRaw.mockResolvedValue([]);
  m.tx.$executeRaw.mockResolvedValue(1);
  m.transaction.mockImplementation(async (work: (tx: typeof m.tx) => unknown) => work(m.tx));
});

for (const [name, call] of callers) it(`${name} notifies the current Sales owner transactionally for each handoff result`, async () => {
  for (const result of outcomes) {
    m.notify.mockClear();
    await call(result);
    expect(m.notify).toHaveBeenCalledWith(m.tx, expect.objectContaining({
      companyId: m.actor.companyId,
      recipientUserId: salesOwnerId,
      actorUserId: m.actor.id,
      eventType: "SALES_HANDOFF_ASSIGNED",
      relatedEntityType: "LEAD_SALES_ACTION",
      navigationTarget: "/workspace/telecalling",
    }));
    expect(m.tx.$executeRaw).toHaveBeenCalled();
  }
});

for (const [name, call] of callers) it(`${name} does not create a handoff notification for an ordinary call result`, async () => {
  await call("CONNECTED");
  expect(m.notify).not.toHaveBeenCalled();
});

for (const [name, call] of callers) it(`${name} uses the owner read under lock after reassignment`, async () => {
  const newOwner = "55555555-5555-4555-8555-555555555555";
  m.lock.mockResolvedValue(newOwner);
  await expect(call("INTERESTED")).resolves.toMatchObject({ handoffCreated: true });
  expect(m.notify).toHaveBeenCalledWith(m.tx, expect.objectContaining({recipientUserId: newOwner}));
});
