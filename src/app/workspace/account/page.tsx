import {transactionLauncherForRole} from "@/lib/account/transaction-launcher";
import {enabledModulesForCompany} from "@/lib/account/modules";
import {db} from "@/lib/db";
import { canUsePermission } from "@/lib/auth/permissions";
import { AccountMobileHome } from "@/components/account/account-mobile-home";
import { requireAccountWorkspace } from "@/lib/auth/authorization";
import { resolveAccountBranchContext } from "@/lib/account/branch-context";
import { accountMobileHomeData } from "@/lib/account/mobile-home";
export const metadata = { title: "Account home | SalesPunch360" };
// The policy-driven Menu preserves the double-entry ledger., Expenses & Other Income,
// and Cash, Bank, Capital & Loans while Home stays focused on daily mobile work.
type Query = {
  branchId?: string;
  scope?: string;
  tab?: string;
  q?: string;
  types?: string;
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const actor = await requireAccountWorkspace(),
    query = await searchParams,
    resolved = await resolveAccountBranchContext(actor, {
      branchId: query.branchId,
      scope: query.scope,
    }),
    tab = query.tab === "parties" ? "parties" : "transactions",
    data = await accountMobileHomeData(actor, resolved.context, {
      tab,
      includeNonCommercial:true,
      q: query.q,
      types: query.types?.split(","),
    });
  const settings=await db.accountSettings.findUnique({where:{companyId:actor.companyId!},select:{transactionDefaults:true}});
  const defaults=settings?.transactionDefaults as {transactionPreferences?:unknown}|null;
  const rawShareAs=(defaults?.transactionPreferences as {shareAs?:unknown}|undefined)?.shareAs;
  const shareAs=rawShareAs==="PDF"?"PDF":rawShareAs==="IMAGE"?"IMAGE":"ASK";
  return (
    <AccountMobileHome
      launcherGroups={transactionLauncherForRole(actor.accountRole,await enabledModulesForCompany(actor.companyId!),resolved.context.mode==="BRANCH"?resolved.context.branchId:undefined)}
      shareAs={shareAs}
      canEditSharePreference={actor.accountRole==="ACCOUNT_ADMIN"}
      tab={tab}
      unavailableFilters={data.unavailableFilters}
      transactions={data.transactions}
      parties={data.parties}
      q={data.q}
      canCreateParty={canUsePermission(
        actor,
        "SALESPUNCH360_ACCOUNT",
        "ACCOUNT_ACCOUNTS",
      )}
      canCreateSale={canUsePermission(
        actor,
        "SALESPUNCH360_ACCOUNT",
        "ACCOUNT_SALES_ENTRY",
      )}
      selectedTypes={data.types}
      searchScope={
        resolved.context.mode === "COMPANY"
          ? { scope: "all" }
          : { branchId: resolved.context.branchId }
      }
    />
  );
}
