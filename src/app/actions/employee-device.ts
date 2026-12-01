"use server";
import {revalidatePath} from "next/cache";
import {getProductUserManagementContext} from "@/lib/users/product-user-management";
import {resetMobileDeviceForUser} from "@/lib/mobile/device-binding";
import {requiresMobileDeviceLock} from "@/lib/auth/workspace-policy";
import {db} from "@/lib/db";
export async function resetEmployeeDeviceAction(_state:{error?:string;success?:string},form:FormData):Promise<{error?:string;success?:string}>{
 const ctx=await getProductUserManagementContext();
 const companyId=ctx.actor.companyId, id=String(form.get("employeeId")??"");
 if(ctx.actor.salesRole!=="PRIMARY_ADMIN"||!companyId)return {error:"Not authorized"};
 const target=await db.user.findFirst({where:{id,companyId},select:{salesRole:true,managerType:true}});
 if(!target||!requiresMobileDeviceLock(target))return {error:"Device binding is not available for this employee."};
 await resetMobileDeviceForUser(companyId,id);
 revalidatePath("/workspace/employees/sales/edit/"+id);
 return {success:"Registered device reset. The employee can sign in on a new phone."};
}
