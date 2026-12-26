import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("C07 — Global Calendar Date Picker contracts (Web & Android)", () => {
  it("provides reusable Web CalendarDatePicker and applies it across Edit User, Create User, GPS, Sales Reports, and Account Reports", () => {
    const picker = readFileSync("src/components/ui/calendar-date-picker.tsx", "utf8");
    expect(picker).toContain("export function CalendarDatePicker");
    expect(picker).toContain("Select month");
    expect(picker).toContain("Select year");

    for (const file of [
      "src/app/workspace/employees/sales/edit/[id]/page.tsx",
      "src/app/workspace/employees/employee-manager.tsx",
      "src/app/workspace/employees/sales/new/[kind]/manager-create-form.tsx",
      "src/app/workspace/employees/sales/new/[kind]/sales-create-form.tsx",
      "src/components/workspace/report-filters.tsx",
      "src/components/account/report-date-range.tsx",
      "src/app/workspace/reports/gps/page.tsx",
    ]) {
      expect(readFileSync(file, "utf8")).toContain("CalendarDatePicker");
    }
  });

  it("replaces manual YYYY-MM-DD OutlinedTextField date inputs across Android screens with reusable DateField", () => {
    const dateField = readFileSync("android/app/src/main/java/com/salespunch360/mobile/ui/DateField.kt", "utf8");
    expect(dateField).toContain("enabled: Boolean = true");
    expect(dateField).toContain("allowClear: Boolean = false");
    expect(dateField).toContain("DatePickerDialog");

    for (const file of [
      "android/app/src/main/java/com/salespunch360/mobile/ui/EmployeesScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/sales/SalesDocumentEditor.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/sales/CustomerReceiptScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/sales/ChallanReturnDialog.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/expense/ExpenseScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/money/MoneyScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/money/ChequeScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/accounting/FinancialYearScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/reports/AccountReportsScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/inventory/InventoryScreen.kt",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src).toContain("DateField");
      expect(src).not.toContain('label={Text("Date (YYYY-MM-DD)")}');
      expect(src).not.toContain('label={Text("Date of joining · YYYY-MM-DD")}');
    }
  });
});

describe("C08 — Global Password Visibility contracts (Web & Android)", () => {
  it("provides reusable Web PasswordField & PasswordConfirmFields with independent eye icons and immediate mismatch indication", () => {
    const pwd = readFileSync("src/components/ui/password-field.tsx", "utf8");
    expect(pwd).toContain("Hide password");
    expect(pwd).toContain("Show password");
    expect(pwd).toContain("Passwords do not match.");

    for (const file of [
      "src/app/workspace/change-password/password-form.tsx",
      "src/app/workspace/employees/employee-manager.tsx",
      "src/app/workspace/employees/product-user-manager.tsx",
      "src/app/workspace/employees/sales/new/[kind]/manager-create-form.tsx",
      "src/app/workspace/employees/sales/new/[kind]/sales-create-form.tsx",
      "src/app/workspace/employees/sales/new/[kind]/page.tsx",
      "src/app/workspace/employees/sales/new/telecaller/page.tsx",
      "src/app/workspace/employees/account/new/[role]/page.tsx",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toContain('type="password"');
      expect(src.includes("PasswordField") || src.includes("PasswordConfirmFields")).toBe(true);
    }
  });

  it("provides reusable Android PasswordField across Login, Employees, Telecallers, Change Password, and Account Admin", () => {
    const pwd = readFileSync("android/app/src/main/java/com/salespunch360/mobile/ui/PasswordField.kt", "utf8");
    expect(pwd).toContain("Icons.Default.VisibilityOff");
    expect(pwd).toContain("Icons.Default.Visibility");

    for (const file of [
      "android/app/src/main/java/com/salespunch360/mobile/ui/EmployeesScreen.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/AccountScreens.kt",
      "android/app/src/main/java/com/salespunch360/mobile/ui/account/admin/AccountAdministrationScreen.kt",
    ]) {
      expect(readFileSync(file, "utf8")).toContain("PasswordField");
    }
    const login = readFileSync("android/app/src/main/java/com/salespunch360/mobile/ui/LoginScreen.kt", "utf8");
    expect(login).toContain("confirm.isNotEmpty()&&password!=confirm");
  });
});

describe("C09 — Global Save and Action Feedback contracts (Web & Android)", () => {
  it("mounts global ActionFeedbackProvider in Web workspace layout and uses SaveSubmitButton on Edit User Travel Expense", () => {
    const layout = readFileSync("src/app/workspace/layout.tsx", "utf8");
    const editUser = readFileSync("src/app/workspace/employees/sales/edit/[id]/page.tsx", "utf8");
    expect(layout).toContain("ActionFeedbackProvider");
    expect(editUser).toContain("<SaveSubmitButton>Save Travel Settings</SaveSubmitButton>");
  });

  it("mounts global AppFeedbackSnackbarHost in Android AppShell & NativeAccountApp and emits feedback from ViewModels", () => {
    const appShell = readFileSync("android/app/src/main/java/com/salespunch360/mobile/ui/AppShell.kt", "utf8");
    const accountApp = readFileSync("android/app/src/main/java/com/salespunch360/mobile/ui/account/NativeAccountApp.kt", "utf8");
    const empVm = readFileSync("android/app/src/main/java/com/salespunch360/mobile/EmployeesViewModel.kt", "utf8");
    const compVm = readFileSync("android/app/src/main/java/com/salespunch360/mobile/CompanyViewModel.kt", "utf8");

    expect(appShell).toContain("AppFeedbackSnackbarHost");
    expect(accountApp).toContain("AppFeedbackSnackbarHost");
    expect(empVm).toContain("User details saved successfully.");
    expect(empVm).toContain("AppFeedback.showSuccess");
    expect(compVm).toContain("AppFeedback.showSuccess");
  });
});
