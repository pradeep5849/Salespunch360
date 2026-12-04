import { describe, expect, it } from "vitest";
import { isPlayReviewPrincipal } from "./play-review-policy";

const companyId = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const other = "00000000-0000-4000-8000-000000000003";
const allowlist = companyId + ":" + id;

describe("Play review authentication isolation", () => {
  it("accepts only the configured pair", () => {
    expect(isPlayReviewPrincipal({ id, companyId }, allowlist)).toBe(true);
    expect(isPlayReviewPrincipal({ id: other, companyId }, allowlist)).toBe(false);
    expect(isPlayReviewPrincipal({ id, companyId: other }, allowlist)).toBe(false);
  });
  it("fails closed for empty or malformed configuration", () => {
    for (const value of ["", "*", id, companyId, "invalid:invalid"]) {
      expect(isPlayReviewPrincipal({ id, companyId }, value)).toBe(false);
    }
    expect(isPlayReviewPrincipal({ id, companyId: null }, allowlist)).toBe(false);
    expect(isPlayReviewPrincipal({ id: "invalid", companyId: "invalid" }, "invalid:invalid")).toBe(false);
  });
  it("matches complete entries in a comma separated allowlist", () => {
    expect(isPlayReviewPrincipal({ id, companyId }, other + ":" + other + ", " + allowlist)).toBe(true);
    expect(isPlayReviewPrincipal({ id, companyId }, allowlist + "extra")).toBe(false);
  });
});
