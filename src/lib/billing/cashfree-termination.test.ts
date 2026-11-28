import { afterEach, expect, it, vi } from "vitest";
import { terminateCashfreeOrder } from "./cashfree-client";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it.each(["sandbox", "production"])(
  "uses authenticated %s PATCH without creating a session",
  async (environment) => {
    vi.stubEnv("CASHFREE_ENV", environment);
    vi.stubEnv("CASHFREE_APP_ID", "synthetic-app");
    vi.stubEnv("CASHFREE_SECRET_KEY", "synthetic-secret");
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json({ order_status: "TERMINATION_REQUESTED" }),
      );
    vi.stubGlobal("fetch", fetcher);
    await terminateCashfreeOrder("11111111-1111-4111-8111-111111111111");
    expect(fetcher).toHaveBeenCalledWith(
      `https://${environment === "production" ? "api" : "sandbox"}.cashfree.com/pg/orders/11111111-1111-4111-8111-111111111111`,
      expect.objectContaining({
        method: "PATCH",
        redirect: "error",
        cache: "no-store",
        headers: expect.objectContaining({
          "x-api-version": "2023-08-01",
          "x-client-id": "synthetic-app",
          "x-client-secret": "synthetic-secret",
        }),
        body: JSON.stringify({ order_status: "TERMINATED" }),
      }),
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);
