import { describe, expect, it } from "vitest";
import {
  DEFAULT_COUNTRY,
  filterCountries,
  normalizePhoneToE164,
  splitPhoneByCountry,
  validatePhoneForCountry,
} from "./countries";

describe("international country code phone helpers (PL-022)", () => {
  it("defaults to India +91 with emoji flag", () => {
    expect(DEFAULT_COUNTRY.code).toBe("IN");
    expect(DEFAULT_COUNTRY.dial).toBe("+91");
    expect(DEFAULT_COUNTRY.flag).toBe("🇮🇳");
  });

  it("normalizes local numbers to E.164 and strips leading zeros", () => {
    expect(normalizePhoneToE164("IN", "098765 43210")).toBe("+919876543210");
    expect(normalizePhoneToE164("AE", "050-123-4567")).toBe("+971501234567");
    expect(normalizePhoneToE164("US", "415 555 0100")).toBe("+14155550100");
  });

  it("validates country-specific mobile digit lengths", () => {
    expect(validatePhoneForCountry("IN", "9876543210")).toEqual({
      valid: true,
      e164: "+919876543210",
    });
    expect(validatePhoneForCountry("IN", "98765").valid).toBe(false);
    expect(validatePhoneForCountry("AE", "501234567")).toEqual({
      valid: true,
      e164: "+971501234567",
    });
    expect(validatePhoneForCountry("SG", "81234567").valid).toBe(true);
    expect(validatePhoneForCountry("SG", "8123456789").valid).toBe(false);
  });

  it("splits existing saved E.164 numbers back to country and local digits", () => {
    expect(splitPhoneByCountry("+971501234567")).toEqual({
      code: "AE",
      local: "501234567",
    });
    expect(splitPhoneByCountry("+919876543210")).toEqual({
      code: "IN",
      local: "9876543210",
    });
    expect(splitPhoneByCountry("9123456789")).toEqual({
      code: "IN",
      local: "9123456789",
    });
    expect(splitPhoneByCountry("919876543210")).toEqual({
      code: "IN",
      local: "9876543210",
    });
    expect(splitPhoneByCountry("")).toEqual({ code: "IN", local: "" });
  });

  it("filters searchable countries by name, ISO code, or dialing code", () => {
    expect(filterCountries("emirates").some((c) => c.code === "AE")).toBe(true);
    expect(filterCountries("+65").some((c) => c.code === "SG")).toBe(true);
    expect(filterCountries("zzznomatch")).toEqual([]);
  });
});
