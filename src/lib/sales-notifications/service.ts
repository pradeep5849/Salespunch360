import {pageWindow,pageResult} from "@/lib/pagination";
import type {Prisma} from "@prisma/client";
import {db} from "@/lib/db";
import {requireSalesWorkspace,requireSalesWorkspaceForMutation} from "@/lib/auth/authorization";
import {isTelecaller} from "@/lib/telecalling/policy";
import {indiaDateText,parseIndiaBusinessDate} from "@/lib/follow-up-tasks/date";

export const FOLLOW_UP_DUE_SOON_DAYS=1;
export type SalesNotificationInput={companyId:string;recipientUserId:string;actorUserId?:string|null;eventType:string;title:string;body:string;relatedEntityType?:string;relatedEntityId?:string;navigationTarget?:string;dedupeKey:string};
type NotificationTx=Pick<Prisma.TransactionClient,"salesNotification"|"user">;

/** Recipient/company validation and the unique recipient+event key make event creation tenant-safe and retry-safe. */
export async function createSalesNotification(tx:NotificationTx,input:SalesNotificationInput){
 const recipient=await tx.user.findFirst({where:{id:input.recipientUserId,companyId:input.companyId,isActive:true,OR:[{salesAccessActive:true},{salesRole:"SALES",designation:{equals:"Telecaller",mode:"insensitive"}}]},select:{id:true,salesRole:true,designation:true}});
 if(!recipient||!telecallerMayReceive(input.eventType,recipient))return null;
 return tx.salesNotification.upsert({where:{recipientUserId_dedupeKey:{recipientUserId:input.recipientUserId,dedupeKey:input.dedupeKey}},create:{...input,actorUserId:input.actorUserId??null},update:{}});
}

export async function notifySalesAdmins(tx:NotificationTx,input:Omit<SalesNotificationInput,"recipientUserId">){
 const recipients=await tx.user.findMany({where:{companyId:input.companyId,isActive:true,salesAccessActive:true,salesRole:{in:["PRIMARY_ADMIN","ADMIN"]}},select:{id:true}});
 return Promise.all(recipients.map(({id})=>createSalesNotification(tx,{...input,recipientUserId:id})));
}

/** Field activity is visible to admins and the active supervising manager only. */
export async function notifyFieldSupervisors(tx:NotificationTx,input:Omit<SalesNotificationInput,"recipientUserId">){
 const actor=input.actorUserId?await tx.user.findFirst({where:{id:input.actorUserId,companyId:input.companyId,isActive:true,salesAccessActive:true,salesRole:"SALES"},select:{managerId:true}}):null;
 const recipients=await tx.user.findMany({where:{companyId:input.companyId,isActive:true,salesAccessActive:true,OR:[{salesRole:{in:["PRIMARY_ADMIN","ADMIN"]}},...(actor?.managerId?[{id:actor.managerId,salesRole:"MANAGER" as const}]:[])]},select:{id:true}});
 return Promise.all(recipients.map(({id})=>createSalesNotification(tx,{...input,recipientUserId:id})));
}

export async function listSalesNotificationsForActor(actor:{id:string;companyId:string},take=50,page:unknown=1){
 const window=pageWindow({page,pageSize:Math.min(Math.max(take,1),100)});
 const where={companyId:actor.companyId,recipientUserId:actor.id};
 const [items,unreadCount]=await Promise.all([db.salesNotification.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],take:window.take,skip:window.skip}),db.salesNotification.count({where:{...where,readAt:null}})]);
 return{...pageResult(items,{page:window.page,pageSize:window.pageSize}),unreadCount};
}
export async function listSalesNotifications(page:unknown=1){const actor=await requireSalesWorkspace();return listSalesNotificationsForActor(actor,50,page);}
export async function markSalesNotificationRead(id:string){const actor=await requireSalesWorkspaceForMutation();return db.salesNotification.updateMany({where:{id,companyId:actor.companyId,recipientUserId:actor.id,readAt:null},data:{readAt:new Date()}});}
export async function markAllSalesNotificationsRead(){const actor=await requireSalesWorkspaceForMutation();return db.salesNotification.updateMany({where:{companyId:actor.companyId,recipientUserId:actor.id,readAt:null},data:{readAt:new Date()}});}

/** Idempotent reminder sweep. It may safely be invoked repeatedly by the existing maintenance runner. */
export async function generateFollowUpReminders(now=new Date()){
 const today=parseIndiaBusinessDate(indiaDateText(now));
 const soonEnd=new Date(today.getTime()+(FOLLOW_UP_DUE_SOON_DAYS+1)*86_400_000);
 let cursor:string|undefined;let processed=0,created=0;
 for(;;){
 const tasks=await db.followUpTask.findMany({where:{status:"PENDING",dueDate:{lt:soonEnd}},select:{id:true,companyId:true,assignedUserId:true,dueDate:true,callbackAt:true,lead:{select:{id:true,title:true}},assignedUser:{select:{designation:true,salesRole:true,managerId:true}}},orderBy:{id:"asc"},take:200,...(cursor?{cursor:{id:cursor},skip:1}:{})});
 if(!tasks.length)break;
 processed+=tasks.length;
 for(const task of tasks){
  const overdue=task.callbackAt?task.callbackAt<now:task.dueDate<today,eventType=overdue?"FOLLOW_UP_OVERDUE":"FOLLOW_UP_DUE_SOON",dateKey=indiaDateText(task.dueDate);
  const recipients=new Set<string>([task.assignedUserId]);
  const admins=overdue?await db.user.findMany({where:{companyId:task.companyId,isActive:true,salesAccessActive:true,salesRole:{in:["PRIMARY_ADMIN","ADMIN"]}},select:{id:true}}):[];
  admins.forEach(x=>recipients.add(x.id));
  if(overdue&&task.assignedUser.managerId)recipients.add(task.assignedUser.managerId);
  for(const recipientUserId of recipients){const result=await createSalesNotification(db,{companyId:task.companyId,recipientUserId,eventType,title:overdue?"Follow-up overdue":"Follow-up due soon",body:`${task.lead.title} is ${overdue?"overdue":`due on ${dateKey}`}.`,relatedEntityType:"FOLLOW_UP",relatedEntityId:task.id,navigationTarget:`/workspace/follow-up-tasks?status=${overdue?"OVERDUE":task.dueDate>today?"UPCOMING":"TODAY"}&leadId=${task.lead.id}`,dedupeKey:`${eventType}:${task.id}:${dateKey}`});if(result)created++;}
 }
 cursor=tasks[tasks.length-1].id;
 if(tasks.length<200)break;
 }
 return{processed,created};
}

export function telecallerMayReceive(eventType:string,user:{salesRole:string|null;designation?:string|null}){
 return !isTelecaller(user)||["FOLLOW_UP_ASSIGNED","FOLLOW_UP_DUE_SOON","FOLLOW_UP_OVERDUE","FOLLOW_UP_RESCHEDULED","FOLLOW_UP_CANCELLED","FOLLOW_UP_REASSIGNED_AWAY"].includes(eventType);
}
