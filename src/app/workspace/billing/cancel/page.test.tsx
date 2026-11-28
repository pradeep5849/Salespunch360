import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Prisma } from "@prisma/client";
const m = vi.hoisted(() => ({ order: vi.fn() }));
vi.mock("@/lib/billing/service", () => ({
  billingOrderForCurrentCompany: m.order,
}));
vi.mock("@/app/actions/billing", () => ({ cancelPendingOrderAction: vi.fn() }));
import Page from "./page";
beforeEach(() =>
  m.order.mockResolvedValue({
    id: "order",
    status: "PENDING",
    canCancel: true,
    providerOrderId: "order",
    totalAmount: new Prisma.Decimal("50.25"),
    currency: "INR",
  }),
);
it("shows a separate explicit cancellation confirmation for a started gateway order without checkout", async () => {
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve({ order: "order" }) }),
  );
  expect(html).toContain("confirmCancellation");
  expect(html).toContain("required");
  expect(html).toContain("Confirm cancellation");
  expect(html).not.toContain("Pay now");
  expect(html).not.toContain("cashfree.js");
  expect(html).not.toContain("Opening secure payment");
  expect(html).toContain("/workspace/billing/history");
});
it("displays safe reconciliation errors without inviting another payment", async () => {
  const html = renderToStaticMarkup(
    await Page({
      searchParams: Promise.resolve({
        order: "order",
        error: "PAYMENT_RECONCILIATION_REQUIRED",
      }),
    }),
  );
  expect(html).toContain("Cancellation is not complete");
  expect(html).not.toContain("Pay now");
});
it.each(["PAID", "CANCELLED"])(
  "does not allow confirmation for %s",
  async (status) => {
    m.order.mockResolvedValue({ ...(await m.order()), status });
    const html = renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve({ order: "order" }) }),
    );
    expect(html).not.toContain("confirmCancellation");
    expect(html).toContain(status);
  },
);
it("denies cancellation controls for read-only billing access", async () => {
  m.order.mockResolvedValue({ ...(await m.order()), canCancel: false });
  expect(
    renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve({ order: "order" }) }),
    ),
  ).not.toContain("confirmCancellation");
});
