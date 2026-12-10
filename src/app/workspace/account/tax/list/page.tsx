import { saveTaxCatalogEntry } from "@/lib/account/tax-catalog";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import {
  TaxListReference,
  type CustomTaxGroup,
  type CustomTaxRate,
} from "@/components/account/tax-list-reference";
import {
  requirePermission,
  requirePermissionForMutation,
} from "@/lib/auth/authorization";
import { db } from "@/lib/db";

async function saveEntry(kind: "RATE" | "GROUP", form: FormData) {
  try {
    await saveTaxCatalogEntry(
      await requirePermissionForMutation("ACCOUNT_SETTINGS"),
      kind,
      form,
    );
  } catch (error) {
    if (error instanceof ZodError) return { saveError: "TAX_CATALOG_INVALID_INPUT" };
    if (
      error instanceof Error &&
      ["TAX_CATALOG_FULL", "TAX_GROUP_SPLIT_MUST_MATCH_RATE"].includes(
        error.message,
      )
    )
      return { saveError: error.message };
    throw error;
  }
  revalidatePath("/workspace/account/tax/list");
}

type TaxCatalog = {
  customRates?: CustomTaxRate[];
  customGroups?: CustomTaxGroup[];
};
export default async function Page() {
  const actor = await requirePermission("ACCOUNT_SETTINGS"),
    companyId = actor.companyId!;
  const current = await db.accountSettings.findUnique({
    where: { companyId },
    select: { transactionDefaults: true },
  });
  const defaults =
    (current?.transactionDefaults as Record<string, unknown> | null) ?? {};
  const catalog = (defaults.taxCatalog as TaxCatalog | undefined) ?? {};
  async function addRate(fd: FormData) {
    "use server";
    return saveEntry("RATE", fd);
  }
  async function addGroup(fd: FormData) {
    "use server";
    return saveEntry("GROUP", fd);
  }
  return (
    <TaxListReference
      customRates={catalog.customRates ?? []}
      customGroups={catalog.customGroups ?? []}
      addRate={addRate}
      addGroup={addGroup}
    />
  );
}
