import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
const url = process.env.PLAY_REVIEW_TEST_DATABASE_URL;
if (
  url &&
  (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_ci"))
)
  throw new Error("Isolated local *_ci database required");
const client = new PrismaClient({
  datasources: {
    db: { url: url ?? "postgresql://test:test@localhost:5432/play_review_ci" },
  },
});
const jar = new Map<string, string>();
vi.mock("@/lib/db", () => ({
  db: new Proxy(
    {},
    {
      get: (_, key) => {
        const value = client[key as keyof PrismaClient];
        return typeof value === "function" ? value.bind(client) : value;
      },
    },
  ),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (key: string) => (jar.has(key) ? { value: jar.get(key) } : undefined),
    set: (key: string, value: string) => jar.set(key, value),
    delete: (key: string) => jar.delete(key),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error("REDIRECT:" + path);
  },
}));
vi.mock("@/lib/analytics/server", () => ({
  queueLoginAnalytics: async () => undefined,
}));
import {
  provisionPlayReviewDemos,
  type PlayReviewReport,
} from "./play-review-provisioning";
import {
  playReviewCompanies,
  playReviewEmail,
} from "./play-review-demo-config";
import { POST as login } from "@/app/api/v1/mobile/auth/login/route";
import { GET as phoneStatus } from "@/app/api/v1/mobile/auth/verify-phone/route";
import { authenticateMobileToken, revokeMobileToken } from "@/lib/mobile/auth";
import { signIn, signOut } from "@/app/actions/auth";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { requireUserForMutation } from "@/lib/auth/authorization";
import { switchWorkspace } from "@/app/actions/workspace-context";
import { effectiveEntitlement } from "@/lib/billing/entitlement";
import { hashPassword } from "@/lib/auth/password";
const password = "Aa9!" + randomBytes(24).toString("base64url");
const ownershipSecret = randomBytes(48).toString("hex");
let report: PlayReviewReport;
const request = (
  email: string,
  suppliedPassword = password,
  deviceId = randomUUID(),
) =>
  new Request("http://localhost/api/v1/mobile/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: email,
      password: suppliedPassword,
      deviceId,
    }),
  });
const form = (email: string) => {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
};

describe.skipIf(!url)(
  "transactional Play review provisioning and real authentication",
  () => {
    beforeAll(async () => {
      vi.stubEnv("FIRST_USE_PHONE_VERIFICATION_ENABLED", "true");
      // Never repurpose an existing fixture namespace: use a new, dedicated database.
      expect(
        await client.company.count({
          where: { slug: { in: playReviewCompanies.map((c) => c.slug) } },
        }),
      ).toBe(0);
    });
    afterAll(async () => {
      vi.unstubAllEnvs();
      await client.$disconnect();
    });
    it("reserved email conflicts roll back every company and never adopt an unrelated user", async () => {
      const company = await client.company.create({
        data: { name: "Unrelated fixture", slug: randomUUID() },
      });
      const user = await client.user.create({
        data: {
          companyId: company.id,
          email: playReviewEmail(
            playReviewCompanies[2],
            playReviewCompanies[2].roles[0],
          ),
          name: "Unrelated",
          role: "SALES",
          passwordHash: await hashPassword(password),
        },
      });
      await expect(
        provisionPlayReviewDemos(client, { password, ownershipSecret }),
      ).rejects.toThrow("PLAY_REVIEW_RESERVED_EMAIL_CONFLICT");
      expect(
        await client.company.count({
          where: { slug: { in: playReviewCompanies.map((c) => c.slug) } },
        }),
      ).toBe(0);
      expect(
        (await client.user.findUniqueOrThrow({ where: { id: user.id } }))
          .companyId,
      ).toBe(company.id);
      await client.user.delete({ where: { id: user.id } });
    }, 120000);
    it("an existing reserved company is never adopted even with matching names", async () => {
      const company = await client.company.create({
        data: {
          name: playReviewCompanies[0].name,
          slug: playReviewCompanies[0].slug,
        },
      });
      await expect(
        provisionPlayReviewDemos(client, { password, ownershipSecret }),
      ).rejects.toThrow("PLAY_REVIEW_RESERVED_COMPANY_CONFLICT");
      await client.company.delete({ where: { id: company.id } });
    }, 120000);
    it("provisions 3 isolated companies, 20 users, usable subscriptions and only basic fictional data", async () => {
      report = await provisionPlayReviewDemos(client, {
        password,
        ownershipSecret,
      });
      expect(report.createdCompanies).toBe(3);
      expect(report.companies.map((c) => c.users.length)).toEqual([6, 4, 10]);
      expect(
        new Set(report.environment.PLAY_REVIEW_PRINCIPALS.split(",")).size,
      ).toBe(20);
      vi.stubEnv(
        "PLAY_REVIEW_PRINCIPALS",
        report.environment.PLAY_REVIEW_PRINCIPALS,
      );
      for (const company of report.companies) {
        const users = await client.user.findMany({
          where: { companyId: company.id },
        });
        expect(
          users.every(
            (u) =>
              u.role !== "SUPER_ADMIN" &&
              u.emailVerifiedAt &&
              u.legalAcceptedAt &&
              !u.phoneVerifiedAt,
          ),
        ).toBe(true);
        expect(
          (await effectiveEntitlement(company.id)).operationalWritesAllowed,
        ).toBe(true);
        expect(
          await client.customer.count({ where: { companyId: company.id } }),
        ).toBe(3);
        expect(
          await client.billingOrder.count({ where: { companyId: company.id } }),
        ).toBe(0);
        expect(
          await client.attendance.count({ where: { companyId: company.id } }),
        ).toBe(0);
        if (company.edition !== "SALESPUNCH360_ACCOUNT") {
          expect(
            await client.lead.count({ where: { companyId: company.id } }),
          ).toBe(3);
          expect(
            await client.followUpTask.count({
              where: { companyId: company.id },
            }),
          ).toBe(3);
          expect(
            users.find(
              (u) =>
                u.id ===
                company.users.find((u) => u.key === "sales-employee")!.id,
            )!.managerId,
          ).toBe(company.users.find((u) => u.key === "sales-manager")!.id);
        }
        if (company.edition !== "SALESPUNCH360") {
          expect(
            await client.project.count({ where: { companyId: company.id } }),
          ).toBe(1);
          expect(
            await client.accountProduct.count({
              where: { companyId: company.id },
            }),
          ).toBe(2);
          expect(
            await client.ledgerAccount.count({
              where: { companyId: company.id },
            }),
          ).toBeGreaterThan(0);
        }
      }
    }, 120000);
    it("safe concurrent reruns retain identities and sample edits; wrong ownership fails closed", async () => {
      const company = report.companies[0];
      const customer = await client.customer.findFirstOrThrow({
        where: { companyId: company.id },
      });
      await client.customer.update({
        where: { id: customer.id },
        data: { notes: "Reviewer edit retained" },
      });
      const results = await Promise.all([
        provisionPlayReviewDemos(client, { password, ownershipSecret }),
        provisionPlayReviewDemos(client, { password, ownershipSecret }),
      ]);
      for (const next of results) {
        expect(next.createdCompanies).toBe(0);
        expect(next.environment).toEqual(report.environment);
      }
      expect(
        (
          await client.customer.findUniqueOrThrow({
            where: { id: customer.id },
          })
        ).notes,
      ).toBe("Reviewer edit retained");
      await expect(
        provisionPlayReviewDemos(client, {
          password,
          ownershipSecret: randomBytes(48).toString("hex"),
        }),
      ).rejects.toThrow("PLAY_REVIEW_OWNERSHIP_INVALID");
    }, 120000);
    for (const [index, config] of playReviewCompanies.entries())
      for (const role of config.roles) {
        it(`${config.slug} ${role.key}: Android login, different devices, token rotation/logout; permitted Web login`, async () => {
          const company = report.companies[index],
            user = company.users.find((u) => u.key === role.key)!;
          const first = await login(request(user.email));
          expect(first.status).toBe(200);
          const body = await first.json();
          expect(body.phoneVerificationRequired).toBeUndefined();
          expect(body.bootstrap.authorizedWorkspaces).toEqual(user.workspaces);
          const token = "Bearer " + body.accessToken;
          expect((await authenticateMobileToken(token)).companyId).toBe(
            company.id,
          );
          expect(
            await (
              await phoneStatus(
                new Request(
                  "http://localhost/api/v1/mobile/auth/verify-phone",
                  { method: "POST", headers: { Authorization: token } },
                ),
              )
            ).json(),
          ).toMatchObject({ required: false });
          const second = await login(request(user.email));
          expect(second.status).toBe(200);
          const newToken = "Bearer " + (await second.json()).accessToken;
          await expect(authenticateMobileToken(token)).rejects.toThrow(
            "MOBILE_UNAUTHORIZED",
          );
          await revokeMobileToken(newToken);
          await expect(authenticateMobileToken(newToken)).rejects.toThrow(
            "MOBILE_UNAUTHORIZED",
          );
          expect(
            (await login(request(user.email, "wrong-password"))).status,
          ).toBe(401);
          jar.clear();
          if (user.webAllowed) {
            await expect(signIn({}, form(user.email))).rejects.toThrow(
              "REDIRECT:/workspace",
            );
            expect((await getAuthenticatedUser())?.id).toBe(user.id);
            expect((await requireUserForMutation()).companyId).toBe(company.id);
            if (
              role.key === "primary-admin" &&
              config.edition === "SALESPUNCH360_PLUS"
            ) {
              for (const workspace of ["ACCOUNT", "SALES"]) {
                const input = new FormData();
                input.set("workspace", workspace);
                await expect(switchWorkspace(input)).rejects.toThrow(
                  workspace === "ACCOUNT"
                    ? "REDIRECT:/workspace/account"
                    : "REDIRECT:/workspace",
                );
              }
            }
            await expect(signOut()).rejects.toThrow("REDIRECT:/sign-in");
            expect(await getAuthenticatedUser()).toBeNull();
          } else
            expect(await signIn({}, form(user.email))).toMatchObject({
              error: expect.stringContaining("SalesPunch360 app"),
            });
        }, 30000);
      }
    it("new users in a demo company do not inherit OTP or device-lock exceptions", async () => {
      const company = report.companies[0];
      const user = await client.user.create({
        data: {
          companyId: company.id,
          name: "Not authorized reviewer",
          email: randomUUID() + "@example.invalid",
          passwordHash: await hashPassword(password),
          role: "SALES",
          salesRole: "SALES",
          salesAccessActive: true,
          emailVerifiedAt: new Date(),
        },
      });
      const response = await login(request(user.email));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.phoneVerificationRequired).toBe(true);
      await expect(
        authenticateMobileToken("Bearer " + body.accessToken),
      ).rejects.toThrow("MOBILE_PHONE_VERIFICATION_REQUIRED");
      expect((await login(request(user.email))).status).toBe(409);
      await client.user.delete({ where: { id: user.id } });
    });
    it("exports only a private UUID report and rejects repository-local export before mutation", async () => {
      const directory = await mkdtemp(join(tmpdir(), "play-review-report-")),
        reportPath = join(directory, "report.json");
      const env = {
        ...process.env,
        DATABASE_URL: url,
        DIRECT_URL: url,
        PLAY_REVIEW_PASSWORD: password,
        AUTH_SECRET: ownershipSecret,
        PLAY_REVIEW_PROVISION: "true",
        PLAY_REVIEW_REPORT_PATH: reportPath,
      };
      try {
        const result = await promisify(execFile)(
          process.execPath,
          ["--import", "tsx", "scripts/provision-play-review-demos.ts"],
          { env },
        );
        const content = await readFile(reportPath, "utf8");
        expect(JSON.parse(content).environment).toEqual(report.environment);
        expect((await stat(reportPath)).mode & 0o777).toBe(0o600);
        for (const output of [result.stdout, result.stderr, content]) {
          expect(output).not.toContain(password);
          expect(output).not.toContain("$argon2");
        }
        await expect(
          promisify(execFile)(
            process.execPath,
            ["--import", "tsx", "scripts/provision-play-review-demos.ts"],
            {
              env: {
                ...env,
                PLAY_REVIEW_REPORT_PATH: join(
                  process.cwd(),
                  "private-review.json",
                ),
              },
            },
          ),
        ).rejects.toMatchObject({ code: 1 });
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }, 120000);
  },
);
