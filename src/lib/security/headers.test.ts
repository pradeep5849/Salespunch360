import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./headers";
describe("content security policy", () => {
  it("blocks dynamic evaluation in production", () => {
    const policy = contentSecurityPolicy(true);
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("https://maps.googleapis.com");
    expect(policy).toContain("upgrade-insecure-requests");
  });
  it("allows development tooling without forcing localhost to HTTPS", () => {
    expect(contentSecurityPolicy(false)).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(false)).not.toContain(
      "upgrade-insecure-requests",
    );
  });
});

it("uses a nonce without allowing inline or evaluated production scripts", () => {
  const policy = contentSecurityPolicy(true, "fixtureNonce123");
  const script = policy
    .split("; ")
    .find((value) => value.startsWith("script-src "));
  expect(script).toContain("'nonce-fixtureNonce123' 'strict-dynamic'");
  expect(script).not.toContain("'unsafe-inline'");
  expect(script).not.toContain("'unsafe-eval'");
});

it.each([
  [false, null],
  [true, "sandbox"],
  ["sandbox", "sandbox"],
  ["production", "api"],
] as const)("limits Cashfree CSP destinations for mode %s", (mode, host) => {
  const policy = contentSecurityPolicy(true, "fixtureNonce123", mode);
  for (const name of ["img-src", "connect-src", "frame-src", "form-action"]) {
    const directive = policy
      .split("; ")
      .find((value) => value.startsWith(`${name} `));
    expect(directive).toBeDefined();
    if (host) {
      expect(directive).toContain(`https://${host}.cashfree.com`);
      expect(directive).toContain("https://sdk.cashfree.com");
      expect(directive).not.toContain(
        `https://${host === "api" ? "sandbox" : "api"}.cashfree.com`,
      );
      if (host === "api")
        expect(directive).toContain("https://payments.cashfree.com");
      else expect(directive).not.toContain("https://payments.cashfree.com");
    } else {
      expect(directive).not.toContain("cashfree.com");
    }
    expect(directive).not.toContain("https://*.cashfree.com");
  }
  const script = policy
    .split("; ")
    .find((value) => value.startsWith("script-src "));
  if (host) expect(script).toContain("https://sdk.cashfree.com");
  else expect(script).not.toContain("cashfree.com");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
});
