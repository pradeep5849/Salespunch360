import { redirect } from "next/navigation";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { requireTenantUser } from "@/lib/auth/authorization";
import { getCompanyOnboardingStatus } from "@/lib/auth/onboarding-gate";
import { getCompanyProfile } from "@/lib/company/profile";
import { ProfileForm } from "./profile-form";
export const metadata={title:"Company Details"};
export default async function CompanyProfilePage(){const actor=await requireTenantUser();const onboarding=await getCompanyOnboardingStatus(actor.companyId);if(!onboarding.emailVerified)redirect("/workspace/onboarding");const {profile,edition,editable}=await getCompanyProfile();return <main className="employees-shell"><section className="employees-content"><WorkspacePageHeader title="Company Details" backHref={onboarding.companySetupComplete?"/workspace":"/workspace/onboarding"}/><p className="muted">{editable?"Complete the required business details to unlock your workspace.":"Your company’s authoritative business details (view only)."} Tenant IDs and the company slug are never exposed here.</p><ProfileForm profile={profile} edition={edition} editable={editable}/></section></main>}
