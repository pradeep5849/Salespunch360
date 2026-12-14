import { db } from "@/lib/db";

/** Company-owned codes only; this is not an official tax classification catalogue. */
export async function savedScopedHsnCodes(companyId: string) {
  const [products, services] = await Promise.all([
    db.accountProduct.findMany({
      where: { companyId, isActive: true, hsnCode: { not: null } },
      select: { hsnCode: true },
      distinct: ["hsnCode"],
      orderBy: { hsnCode: "asc" },
    }),
    db.accountService.findMany({
      where: { companyId, isActive: true, sacCode: { not: null } },
      select: { sacCode: true },
      distinct: ["sacCode"],
      orderBy: { sacCode: "asc" },
    }),
  ]);
  const productHsnCodes = [
    ...new Set(
      products
        .map((p) => p.hsnCode?.trim())
        .filter((code): code is string => Boolean(code)),
    ),
  ].sort();
  const serviceSacCodes = [
    ...new Set(
      services
        .map((s) => s.sacCode?.trim())
        .filter((code): code is string => Boolean(code)),
    ),
  ].sort();
  return {
    productHsnCodes,
    serviceSacCodes,
    hsnCodes: [...new Set([...productHsnCodes, ...serviceSacCodes])].sort(),
  };
}

export async function savedHsnCodes(companyId: string, kind?: "products" | "services") {
  const scoped = await savedScopedHsnCodes(companyId);
  if (kind === "products") return scoped.productHsnCodes;
  if (kind === "services") return scoped.serviceSacCodes;
  return scoped.hsnCodes;
}
