import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const mocks = vi.hoisted(() => ({
  authenticateMobileToken: vi.fn(),
  mobileCreateExpense: vi.fn(),
  mobileExpensePage: vi.fn(),
}));

vi.mock("@/lib/mobile/auth", () => ({
  authenticateMobileToken: mocks.authenticateMobileToken,
}));

vi.mock("@/lib/mobile/account-expenses", () => ({
  mobileCreateExpense: mocks.mobileCreateExpense,
  mobileExpensePage: mocks.mobileExpensePage,
}));

import { POST } from "./route";

describe("POST /api/v1/mobile/account/expenses validation feedback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authenticateMobileToken.mockResolvedValue({
      id: "user-1",
      companyId: "company-1",
    });
  });

  it("returns structured message and fieldErrors for invalid expense fields", async () => {
    const schema = z.object({
      transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      taxableAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
      categoryId: z.string().min(1),
    });
    const parsed = schema.safeParse({
      transactionDate: "not-a-date",
      taxableAmount: "-5",
      categoryId: "",
    });
    expect(parsed.success).toBe(false);
    mocks.mobileCreateExpense.mockRejectedValue(
      parsed.success ? new Error("unexpected") : parsed.error,
    );

    const response = await POST(
      new Request("https://example.invalid/api/v1/mobile/account/expenses", {
        method: "POST",
        headers: {
          authorization: "Bearer token",
          "content-type": "application/json",
        },
        body: JSON.stringify({}),
      }),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({
      error: "INVALID_INPUT",
      message:
        "Enter a valid expense date (YYYY-MM-DD). Enter a valid positive amount. Select an eligible category.",
      fieldErrors: {
        transactionDate: "Enter a valid expense date (YYYY-MM-DD).",
        taxableAmount: "Enter a valid positive amount.",
        categoryId: "Select an eligible category.",
      },
    });
  });
});
