import { compactSource } from "@/lib/testing/compact-source";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("native Account Project parity", () => {
  it("implements native material workflows without fallback", () => {
    const vm = readFileSync(
        "android/app/src/main/java/com/salespunch360/mobile/ProjectMaterialViewModel.kt",
        "utf8",
      ),
      screen = readFileSync(
        "android/app/src/main/java/com/salespunch360/mobile/ui/account/project/ProjectMaterialScreen.kt",
        "utf8",
      ),
      app = readFileSync(
        "android/app/src/main/java/com/salespunch360/mobile/ui/account/NativeAccountApp.kt",
        "utf8",
      );
    for (const action of ["ISSUE", "CONSUME", "RETURN", "TRANSFER"])
      expect(vm).toContain(action);
    expect(screen).toContain("Available receipt");
    expect(app).toContain("ProjectMaterialScreen");
  });
  it("links native Payment In to Project", () => {
    const vm = readFileSync(
        "android/app/src/main/java/com/salespunch360/mobile/CustomerReceiptViewModel.kt",
        "utf8",
      ),
      screen = readFileSync(
        "android/app/src/main/java/com/salespunch360/mobile/ui/account/sales/CustomerReceiptScreen.kt",
        "utf8",
      );
    expect(vm).toContain('put("projectId"');
    expect(screen).toContain('SelectField("Project"');
    const normalized = compactSource(screen);
    expect(normalized).toContain('listOf(""to"No Project")');
    expect(normalized).toContain(
      "it.branchId==s.branchId&&s.projectCustomers[it.id]==s.customerId",
    );
    expect(normalized).toContain(
      'if(!locked)vm.update{it.copy(projectId=value,invoiceId="",discountAmount="",links=emptyMap())}',
    );
  });
});
