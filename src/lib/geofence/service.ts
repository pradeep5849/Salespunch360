import {db} from "@/lib/db";
import {requirePermission,requirePermissionForMutation} from "@/lib/auth/authorization";
import {AttendancePolicyError} from "@/lib/attendance/policy";
import {customerGeofenceSchema,geofenceSettingsSchema,officeGeofenceSchema,officeLocationSchema} from "./validation";

export async function updateGeofenceSettings(raw:unknown){
  const admin=await requirePermissionForMutation("SALES_SETTINGS");
  if(!admin.companyId)throw new AttendancePolicyError("DISABLED");
  const d=geofenceSettingsSchema.parse(raw);
  return db.company.update({where:{id:admin.companyId},data:{...d,attendanceReferenceLatitude:d.attendanceReferenceLatitude??null,attendanceReferenceLongitude:d.attendanceReferenceLongitude??null,attendanceGeofenceRadiusMeters:d.attendanceGeofenceRadiusMeters??null,customerCheckInGeofenceRadiusMeters:d.customerCheckInGeofenceRadiusMeters??null}});
}

export async function updateOfficeGeofenceSettings(raw:unknown){
  const admin=await requirePermissionForMutation("SALES_SETTINGS");
  if(!admin.companyId)throw new AttendancePolicyError("DISABLED");
  const d=officeGeofenceSchema.parse(raw);
  const existing=await db.company.findUnique({where:{id:admin.companyId},select:{attendanceReferenceLatitude:true,attendanceReferenceLongitude:true,attendanceGeofenceRadiusMeters:true}});
  if(d.attendanceGeofenceEnabled&&(existing?.attendanceReferenceLatitude==null||existing?.attendanceReferenceLongitude==null)){
    throw new Error("OFFICE_LOCATION_REQUIRED");
  }
  return db.company.update({
    where:{id:admin.companyId},
    data:{
      attendanceGeofenceEnabled:d.attendanceGeofenceEnabled,
      ...(d.attendanceGeofenceRadiusMeters!==undefined?{attendanceGeofenceRadiusMeters:d.attendanceGeofenceRadiusMeters}:{}),
    },
    select:{attendanceGeofenceEnabled:true,attendanceReferenceLatitude:true,attendanceReferenceLongitude:true,attendanceGeofenceRadiusMeters:true},
  });
}

export async function updateOfficeLocationSettings(raw:unknown){
  const admin=await requirePermissionForMutation("SALES_SETTINGS");
  if(!admin.companyId)throw new AttendancePolicyError("DISABLED");
  const d=officeLocationSchema.parse(raw);
  return db.company.update({
    where:{id:admin.companyId},
    data:{
      attendanceReferenceLatitude:d.attendanceReferenceLatitude,
      attendanceReferenceLongitude:d.attendanceReferenceLongitude,
    },
    select:{attendanceReferenceLatitude:true,attendanceReferenceLongitude:true},
  });
}

export async function updateCustomerGeofenceSettings(raw:unknown){
  const admin=await requirePermissionForMutation("SALES_SETTINGS");
  if(!admin.companyId)throw new AttendancePolicyError("DISABLED");
  const d=customerGeofenceSchema.parse(raw);
  return db.company.update({
    where:{id:admin.companyId},
    data:{
      customerCheckInGeofenceEnabled:d.customerCheckInGeofenceEnabled,
      ...(d.customerCheckInGeofenceRadiusMeters!==undefined?{customerCheckInGeofenceRadiusMeters:d.customerCheckInGeofenceRadiusMeters}:{}),
    },
    select:{customerCheckInGeofenceEnabled:true,customerCheckInGeofenceRadiusMeters:true},
  });
}

export async function getGeofenceSettings(){
  const admin=await requirePermission("SALES_SETTINGS");
  if(!admin.companyId)throw new AttendancePolicyError("DISABLED");
  return db.company.findUnique({where:{id:admin.companyId},select:{attendanceGeofenceEnabled:true,attendanceReferenceLatitude:true,attendanceReferenceLongitude:true,attendanceGeofenceRadiusMeters:true,customerCheckInGeofenceEnabled:true,customerCheckInGeofenceRadiusMeters:true}});
}
