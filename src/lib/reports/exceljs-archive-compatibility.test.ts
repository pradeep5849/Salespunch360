import { PassThrough, Readable } from "node:stream";
import { createRequire } from "node:module";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { expect, it } from "vitest";

it("resolves a patched unzipper version from ExcelJS", () => {
  const excelRequire = createRequire(
    createRequire(import.meta.url).resolve("exceljs"),
  );
  const { version } = excelRequire("unzipper/package.json") as {
    version: string;
  };
  const [major, minor, patch] = version.split(".").map(Number);
  expect(major > 0 || minor > 12 || (minor === 12 && patch >= 4)).toBe(true);
});

it("preserves archiver-utils synchronous glob exclusions in a brace-containing root", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sp360-{archive}-"));
  try {
    await writeFile(join(directory, "keep.txt"), "fixture");
    await writeFile(join(directory, "secret.txt"), "synthetic-only");
    const excelRequire = createRequire(
      createRequire(import.meta.url).resolve("exceljs"),
    );
    const archiveRequire = createRequire(excelRequire.resolve("archiver"));
    const utilities = archiveRequire("archiver-utils") as {
      file: {
        expand: (options: Record<string, unknown>, pattern: string) => string[];
      };
    };
    expect(
      utilities.file.expand(
        { cwd: directory, root: directory, ignore: ["/secret.txt"] },
        "*.txt",
      ),
    ).toEqual(["keep.txt"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it("round-trips financial values through XLSX archive writing and stream reading", async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report");
  sheet.addRow(["Employee", "Amount", "Notes"]);
  sheet.addRow(["Synthetic café", 98.75, "=untrusted-text"]);
  sheet.getCell("B2").numFmt = "0.00";
  const bytes = await workbook.xlsx.writeBuffer();
  const restored = new ExcelJS.Workbook();
  await restored.xlsx.read(Readable.from([Buffer.from(bytes)]));
  expect(restored.worksheets).toHaveLength(1);
  expect(restored.worksheets[0].getRow(2).values).toEqual([
    undefined,
    "Synthetic café",
    98.75,
    "=untrusted-text",
  ]);
  expect(restored.worksheets[0].getCell("B2").numFmt).toBe("0.00");
});

it("supports streaming archive export and unzipper-backed streaming import", async () => {
  const output = new PassThrough();
  const chunks: Buffer[] = [];
  output.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve, reject) => {
    output.once("end", resolve);
    output.once("error", reject);
  });
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: output,
    useSharedStrings: true,
    useStyles: true,
  });
  const sheet = workbook.addWorksheet("Ledger");
  sheet.addRow(["Reference", "Debit", "Credit"]).commit();
  sheet.addRow(["fixture-1", 90, 0]).commit();
  sheet.addRow(["fixture-2", 0, 90]).commit();
  sheet.commit();
  await workbook.commit();
  await finished;
  const rows: unknown[] = [];
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(
    Readable.from([Buffer.concat(chunks)]),
    { sharedStrings: "cache", styles: "cache", worksheets: "emit" },
  );
  for await (const worksheet of reader) {
    for await (const row of worksheet) rows.push(row.values);
  }
  expect(rows).toEqual([
    [undefined, "Reference", "Debit", "Credit"],
    [undefined, "fixture-1", 90, 0],
    [undefined, "fixture-2", 0, 90],
  ]);
});
