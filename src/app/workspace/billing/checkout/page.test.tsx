import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/auth/authorization";
import CheckoutPage from "./page";

const mocks = vi.hoisted(() => ({
  dashboard: vi.fn(),
  telecaller: vi.fn(),
  quote: vi.fn(),
}));

vi.mock("@/lib/billing/service", () => ({
  billingDashboard: mocks.dashboard,
}));
vi.mock("@/lib/billing/telecaller", () => ({
  getTelecallerBillingOverview: mocks.telecaller,
}));
vi.mock("@/lib/billing/unified-sales-team", () => ({
  quoteUnifiedSalesTeam: mocks.quote,
}));
vi.mock("@/app/actions/billing", () => ({ createOrderAction: vi.fn() }));
vi.mock("@/app/workspace/billing/cart/cart-controls", () => ({
  default: () => <p>Cart controls</p>,
}));

const selection = {
  purchaseMode: "RENEW",
  billingPeriod: "SIX_MONTH",
  salesSeats: "3",
  retainSalesUserIds: ["reviewed-employee-one", "reviewed-employee-two"],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.dashboard.mockResolvedValue({
    hasSales: true,
    company: { productEdition: "SALESPUNCH360" },
    account: { packageCount: 0 },
    prices: [],
  });
  mocks.telecaller.mockResolvedValue({ limit: 0 });
});

it("shows recoverable pricing feedback and retains the reviewed selection", async () => {
  mocks.quote.mockRejectedValueOnce(new Error("PRICING_UNAVAILABLE"));

  const html = renderToStaticMarkup(
    await CheckoutPage({ searchParams: Promise.resolve(selection) }),
  );

  expect(html).toContain('role="alert"');
  expect(html).toContain("Current subscription pricing is unavailable");
  expect(html).toContain("purchaseMode=RENEW");
  expect(html).toContain("salesSeats=3");
  expect(html).toContain("retainSalesUserIds=reviewed-employee-one");
  expect(html).toContain("retainSalesUserIds=reviewed-employee-two");
  expect(html).not.toContain("Cart controls");
});

it("uses a safe fallback for unexpected quote failures", async () => {
  mocks.quote.mockRejectedValueOnce(new Error("internal pricing details"));

  const html = renderToStaticMarkup(
    await CheckoutPage({ searchParams: Promise.resolve(selection) }),
  );

  expect(html).toContain("Unable to load the subscription quote");
  expect(html).not.toContain("internal pricing details");
});

it("keeps pricing prerequisite failures on the same recoverable path", async () => {
  mocks.telecaller.mockRejectedValueOnce(new Error("PRICING_UNAVAILABLE"));

  const html = renderToStaticMarkup(
    await CheckoutPage({ searchParams: Promise.resolve(selection) }),
  );

  expect(html).toContain("Current subscription pricing is unavailable");
  expect(html).toContain("Retry quote");
  expect(mocks.quote).not.toHaveBeenCalled();
});

it("does not turn authorization redirects or errors into a quote review", async () => {
  mocks.dashboard.mockResolvedValueOnce({ hasSales: false });
  await expect(
    CheckoutPage({ searchParams: Promise.resolve(selection) }),
  ).rejects.toThrow("NEXT_REDIRECT");

  mocks.dashboard.mockRejectedValueOnce(new AuthorizationError());
  await expect(
    CheckoutPage({ searchParams: Promise.resolve(selection) }),
  ).rejects.toBeInstanceOf(AuthorizationError);
});

it("offers the existing cart controls after a successful retry", async () => {
  mocks.quote.mockResolvedValueOnce({
    salesSubtotal: 900,
    telecallerSubtotal: 0,
    accountSubtotal: 0,
    subtotal: 900,
    prorated: false,
  });

  const html = renderToStaticMarkup(
    await CheckoutPage({ searchParams: Promise.resolve(selection) }),
  );

  expect(html).toContain("Review renewal");
  expect(html).toContain("Cart controls");
  expect(html).not.toContain("Retry quote");
});
