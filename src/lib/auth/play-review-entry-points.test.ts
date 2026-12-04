import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  user: vi.fn(),
  current: vi.fn(),
  cookie: vi.fn(),
  create: vi.fn(),
  password: vi.fn(),
  origin: vi.fn(),
  rate: vi.fn(),
  fingerprint: vi.fn(),
  analytics: vi.fn(),
  bindUser: vi.fn(),
  execute: vi.fn(),
  query: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: m.user, findFirst: m.bindUser },
    $executeRaw: m.execute,
    $queryRaw: m.query,
    company: {
      findUnique: vi.fn(async () => ({ productEdition: "SALESPUNCH360" })),
    },
  },
}));
vi.mock("@/lib/auth/session", () => ({
  getAuthenticatedUser: m.current,
  createSession: m.create,
  revokeCurrentSession: vi.fn(),
}));
vi.mock("@/lib/auth/crypto", () => ({
  verifyPassword: m.password,
  hashPassword: vi.fn(),
}));
vi.mock("@/lib/security/request", () => ({
  assertTrustedOrigin: m.origin,
  consumeRateLimit: m.rate,
  requestFingerprint: m.fingerprint,
}));
vi.mock("@/lib/analytics/server", () => ({ queueLoginAnalytics: m.analytics }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.cookie }) }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error("REDIRECT:" + path);
  },
}));
vi.mock("@/lib/mobile/auth", () => ({ isMobileEligible: () => true }));
import { signIn } from "@/app/actions/auth";
import { requireUser, requireUserForMutation } from "./authorization";
import { GET as confirmSession } from "@/app/api/auth/session-status/route";
import VerifyMobile from "@/app/verify-mobile/page";
import { verifyAndBindMobileDevice } from "@/lib/mobile/device-binding";
import { bindMobileDevice } from "@/lib/mobile/device-registration";
import type { Prisma } from "@prisma/client";
const id = "11111111-1111-4111-8111-111111111111",
  companyId = "22222222-2222-4222-8222-222222222222",
  other = "33333333-3333-4333-8333-333333333333";
const user = {
  id,
  companyId,
  name: "Synthetic reviewer",
  email: "review@example.invalid",
  passwordHash: "synthetic-hash",
  isActive: true,
  role: "COMPANY_ADMIN",
  salesRole: "PRIMARY_ADMIN",
  accountRole: null,
  salesAccessActive: true,
  accountAccessActive: false,
  managerType: null,
  phone: null,
  phoneVerifiedAt: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("FIRST_USE_PHONE_VERIFICATION_ENABLED", "true");
  vi.stubEnv("PLAY_REVIEW_PRINCIPALS", `${companyId}:${id}`);
  m.current.mockResolvedValue(user);
  m.password.mockResolvedValue(true);
  m.rate.mockResolvedValue(true);
  m.query.mockResolvedValue([]);
  m.user.mockImplementation(
    async (args: { select?: Record<string, boolean> }) =>
      args.select
        ? Object.fromEntries(
            Object.entries(user).filter(([key]) => args.select?.[key]),
          )
        : user,
  );
  m.bindUser.mockResolvedValue({
    ...user,
    role: "SALES",
    salesRole: "SALES",
    company: { productEdition: "SALESPUNCH360" },
  });
});
const form = () => {
  const data = new FormData();
  data.set("email", user.email);
  data.set("password", "synthetic-password");
  return data;
};
it("reviewer Web sign-in verifies password and rate limit, then skips OTP", async () => {
  await expect(signIn({}, form())).rejects.toThrow("REDIRECT:/workspace");
  expect(m.password).toHaveBeenCalled();
  expect(m.rate).toHaveBeenCalled();
  expect(m.create).toHaveBeenCalled();
});
it("a wrong reviewer password never creates a session", async () => {
  m.password.mockResolvedValue(false);
  expect(await signIn({}, form())).toEqual({
    error: "Invalid email or password.",
  });
  expect(m.create).not.toHaveBeenCalled();
});
it("reviewer status cannot bypass the login rate limit", async () => {
  m.rate.mockResolvedValue(false);
  expect(await signIn({}, form())).toEqual({
    error: "Invalid email or password.",
  });
  expect(m.create).not.toHaveBeenCalled();
});
it("normal Web users still go to phone verification", async () => {
  vi.stubEnv("PLAY_REVIEW_PRINCIPALS", `${companyId}:${other}`);
  await expect(signIn({}, form())).rejects.toThrow("REDIRECT:/verify-mobile");
});
it("Web read and mutation gates select the UUID and recognize only the approved pair", async () => {
  expect((await requireUser()).id).toBe(id);
  expect((await requireUserForMutation()).id).toBe(id);
  expect(m.user).toHaveBeenCalledWith(
    expect.objectContaining({ select: expect.objectContaining({ id: true }) }),
  );
  vi.stubEnv("PLAY_REVIEW_PRINCIPALS", `${other}:${id}`);
  await expect(requireUser()).rejects.toThrow("REDIRECT:/verify-mobile");
  await expect(requireUserForMutation()).rejects.toThrow("Not authorized");
});
it("session recovery uses the same reviewer first-use gate", async () => {
  expect(await (await confirmSession()).json()).toMatchObject({
    authenticated: true,
    redirectTo: "/workspace",
  });
  vi.stubEnv("PLAY_REVIEW_PRINCIPALS", "");
  expect(await (await confirmSession()).json()).toMatchObject({
    redirectTo: "/verify-mobile",
  });
});
it("direct reviewer verification-page access redirects to the workspace", async () => {
  await expect(VerifyMobile()).rejects.toThrow("REDIRECT:/workspace");
});
it("both device-binding entry points exempt approved UUID pairs after credential checks", async () => {
  await verifyAndBindMobileDevice(
    user.email,
    "synthetic-password",
    "device-b",
    null,
  );
  expect(m.query).not.toHaveBeenCalled();
  expect(m.execute).toHaveBeenCalledOnce();
  const tx = {
    $executeRaw: m.execute,
    $queryRaw: m.query,
  } as unknown as Prisma.TransactionClient;
  await bindMobileDevice(
    tx,
    { id, companyId, salesRole: "SALES", managerType: null },
    "device-c",
    null,
  );
  expect(m.query).not.toHaveBeenCalled();
});
it("missing company context and normal users retain device mismatch enforcement", async () => {
  const tx = {
    $executeRaw: m.execute,
    $queryRaw: m.query,
  } as unknown as Prisma.TransactionClient;
  await expect(
    bindMobileDevice(
      tx,
      { id, salesRole: "SALES", managerType: null },
      "device-b",
      null,
    ),
  ).rejects.toThrow("MOBILE_DEVICE_MISMATCH");
  vi.stubEnv("PLAY_REVIEW_PRINCIPALS", `${other}:${id}`);
  await expect(
    verifyAndBindMobileDevice(
      user.email,
      "synthetic-password",
      "device-b",
      null,
    ),
  ).rejects.toThrow("MOBILE_DEVICE_MISMATCH");
});

afterEach(() => vi.unstubAllEnvs());
