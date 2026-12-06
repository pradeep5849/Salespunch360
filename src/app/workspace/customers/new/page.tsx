import {WorkspacePageHeader} from "@/components/workspace/workspace-page-header";
import {requirePermission} from "@/lib/auth/authorization";
import {db} from "@/lib/db";
import {operationalBranchContext} from "@/lib/branches/operational-scope";
import {NewCustomerForm} from "./new-customer-form";

export default async function NewCustomerPage(){
 const user=await requirePermission("SALES_CUSTOMERS");
 const isAdmin=user.salesRole==="PRIMARY_ADMIN"||user.salesRole==="ADMIN",isFieldManager=user.salesRole==="MANAGER"&&user.managerType==="FIELD_MANAGER";
 if(!user.companyId||(!isAdmin&&!isFieldManager))throw new Error("Company access required");
 const scope=await operationalBranchContext({...user,companyId:user.companyId}),[branches,assignees]=await Promise.all([db.branch.findMany({where:{companyId:user.companyId,id:{in:scope.branchIds},isActive:true},select:{id:true,name:true},orderBy:[{isPrimary:"desc"},{name:"asc"},{id:"asc"}]}),db.user.findMany({where:{companyId:user.companyId,isActive:true,salesAccessActive:true,...(isFieldManager?{salesRole:"SALES",managerId:user.id}:{OR:[{salesRole:"SALES"},{salesRole:"MANAGER",managerType:"FIELD_MANAGER"}]})},select:{id:true,name:true,salesRole:true,branchAccessScope:true,branchAccesses:{select:{branchId:true}}},orderBy:[{name:"asc"},{id:"asc"}]})]);
 return <main className="customers-shell"><section className="customers-content narrow-content"><WorkspacePageHeader title="Create Lead" backHref="/workspace/customers"/><NewCustomerForm initialCreationRequestKey={crypto.randomUUID()} branches={branches} assignees={assignees} requireAssignee={isFieldManager}/></section></main>;
}
