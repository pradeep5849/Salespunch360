import { spawnSync } from "node:child_process";
const audit = spawnSync("npm", ["audit", "--json"], { encoding: "utf8" });
let report;
try {
  report = JSON.parse(audit.stdout);
} catch {
  console.error("Dependency audit did not return valid results.");
  process.exit(1);
}
if (report.error || !report.vulnerabilities || ![0, 1].includes(audit.status)) {
  console.error("Dependency audit unavailable.");
  process.exit(1);
}
let rejected = false;
for (const [name, finding] of Object.entries(report.vulnerabilities)) {
  if (!["high", "critical"].includes(finding.severity)) continue;
  console.error(`Dependency finding: ${name} (${finding.severity})`);
  rejected = true;
}
const production = spawnSync(
  "npm",
  ["audit", "--omit=dev", "--audit-level=high"],
  { encoding: "utf8" },
);
if (production.status !== 0) {
  console.error("Production dependency audit failed.");
  rejected = true;
}
if (rejected) process.exitCode = 1;
