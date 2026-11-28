import { Prisma } from "@prisma/client";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ history: vi.fn() }));
vi.mock("@/lib/billing/service", () => ({ billingOrderHistory: m.history }));
import Page from "./page";
const order = {
  id: "order",
  provider: "UNCONFIGURED",
  billingPeriod: "YEARLY",
  adminSeats: 1,
  managerSeats: 0,
  salesSeats: 1,
  createdAt: new Date(),
  totalAmount: new Prisma.Decimal(100),
  currency: "INR",
  payments: [],
  paidAt: null,
  telecallerSeats: 0,
};
beforeEach(() =>
  m.history.mockResolvedValue({
    items: [{ ...order, status: "PENDING" }],
    page: 1,
    hasMore: false,
  }),
);
it("routes Cancel separately while preserving the existing payment recovery link", async () => {
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("/workspace/billing/cancel?order=order");
  expect(html).toContain(
    "/workspace/billing/pending?order=order&amp;online=1&amp;returned=1",
  );
  expect(html).not.toContain("Opening secure payment");
});
it("shows CANCELLED after cancellation without pay/cancel links", async () => {
  m.history.mockResolvedValue({
    items: [{ ...order, status: "CANCELLED" }],
    page: 1,
    hasMore: false,
  });
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("CANCELLED");
  expect(html).not.toContain("Cancel unpaid order");
  expect(html).not.toContain("Recover pending payment");
});
