import { randomUUID } from "node:crypto";
import { open, mkdir, lstat, realpath, rename, unlink } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { PrismaClient } from "@prisma/client";
import { provisionPlayReviewDemos } from "./play-review-provisioning";

const client = new PrismaClient({ log: [] });
let committed = false;
async function main() {
  if (process.env.PLAY_REVIEW_PROVISION !== "true" || !process.env.DATABASE_URL)
    throw new Error("PLAY_REVIEW_EXPLICIT_APPROVAL_REQUIRED");
  const target = process.env.PLAY_REVIEW_REPORT_PATH;
  if (!target || !isAbsolute(target))
    throw new Error("PLAY_REVIEW_PRIVATE_REPORT_PATH_REQUIRED");
  await mkdir(dirname(target), { recursive: true, mode: 0o700 });
  const directory = await realpath(dirname(target));
  const destination = resolve(
    directory,
    target.slice(target.lastIndexOf("/") + 1),
  );
  const insideCheckout = relative(await realpath(process.cwd()), destination);
  if (
    !(insideCheckout === ".." || insideCheckout.startsWith(".." + sep)) &&
    !isAbsolute(insideCheckout)
  )
    throw new Error("PLAY_REVIEW_REPORT_MUST_BE_OUTSIDE_CHECKOUT");
  const existing = await lstat(destination).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  });
  if (existing && (!existing.isFile() || existing.isSymbolicLink()))
    throw new Error("PLAY_REVIEW_UNSAFE_REPORT_TARGET");
  const staging = resolve(directory, `.play-review-${randomUUID()}.tmp`);
  const file = await open(staging, "wx", 0o600);
  try {
    const result = await provisionPlayReviewDemos(client, {
      password: process.env.PLAY_REVIEW_PASSWORD ?? "",
      ownershipSecret: process.env.AUTH_SECRET ?? "",
    });
    committed = true;
    await file.writeFile(JSON.stringify(result, null, 2) + "\n");
    await file.sync();
    await file.close();
    await rename(staging, destination);
    console.info(
      `Verified ${result.companies.length} demo companies and ${result.companies.reduce((count, company) => count + company.users.length, 0)} reviewer accounts. Private report exported; configure its server-only UUID allowlist before login verification.`,
    );
  } finally {
    await file.close().catch(() => undefined);
    await unlink(staging).catch(() => undefined);
  }
}
main()
  .catch((error) => {
    const code =
      error instanceof Error && /^PLAY_REVIEW_[A-Z_]+$/.test(error.message)
        ? error.message
        : "PLAY_REVIEW_PROVISIONING_FAILED";
    console.error(code);
    console.error(
      committed
        ? "Demo records committed, but private report export failed. Rerun with a writable report path; existing owned records will be verified safely."
        : "No provisioning transaction committed. No existing real company was adopted or overwritten.",
    );
    process.exitCode = 1;
  })
  .finally(() => client.$disconnect());
