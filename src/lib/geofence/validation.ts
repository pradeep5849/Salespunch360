import {z} from "zod";
import {GEOFENCE_RADIUS_MAX_METERS,GEOFENCE_RADIUS_MIN_METERS} from "./config";

const optionalNumber=z.preprocess(v=>v===""||v==null?undefined:typeof v==="string"?Number(v):v,z.number().finite().optional());
const requiredNumber=z.preprocess(v=>typeof v==="string"&&v.trim()!==""?Number(v):v,z.number().finite());
const radius=optionalNumber.refine(v=>v===undefined||(Number.isInteger(v)&&v>=GEOFENCE_RADIUS_MIN_METERS&&v<=GEOFENCE_RADIUS_MAX_METERS),"Radius must be a whole number from 10 to 100000 meters.");
const optionalLatitude=optionalNumber.refine(v=>v===undefined||(v>=-90&&v<=90),"Latitude must be between -90 and 90.");
const optionalLongitude=optionalNumber.refine(v=>v===undefined||(v>=-180&&v<=180),"Longitude must be between -180 and 180.");

export const geofenceSettingsSchema=z.object({
  attendanceGeofenceEnabled:z.boolean(),
  attendanceReferenceLatitude:optionalLatitude,
  attendanceReferenceLongitude:optionalLongitude,
  attendanceGeofenceRadiusMeters:radius,
  customerCheckInGeofenceEnabled:z.boolean(),
  customerCheckInGeofenceRadiusMeters:radius,
}).strict().superRefine((v,c)=>{
  const hasLat=v.attendanceReferenceLatitude!==undefined;
  const hasLng=v.attendanceReferenceLongitude!==undefined;
  if(hasLat!==hasLng){
    c.addIssue({code:"custom",message:"Both office latitude and longitude must be captured together."});
  }
  if(v.attendanceGeofenceEnabled&&(!hasLat||!hasLng||v.attendanceGeofenceRadiusMeters===undefined)){
    c.addIssue({code:"custom",message:"Office location coordinates and radius are required when office geofence is enabled."});
  }
  if(v.customerCheckInGeofenceEnabled&&v.customerCheckInGeofenceRadiusMeters===undefined){
    c.addIssue({code:"custom",message:"Customer check-in radius is required when customer geofence is enabled."});
  }
});

export const officeGeofenceSchema=z.object({
  attendanceGeofenceEnabled:z.boolean(),
  attendanceGeofenceRadiusMeters:radius,
}).strict().superRefine((v,c)=>{
  if(v.attendanceGeofenceEnabled&&v.attendanceGeofenceRadiusMeters===undefined){
    c.addIssue({code:"custom",message:"Office geofence radius is required when enabled."});
  }
});

export const officeLocationSchema=z.object({
  attendanceReferenceLatitude:requiredNumber.refine(v=>v>=-90&&v<=90,"Latitude must be between -90 and 90."),
  attendanceReferenceLongitude:requiredNumber.refine(v=>v>=-180&&v<=180,"Longitude must be between -180 and 180."),
}).strict();

export const customerGeofenceSchema=z.object({
  customerCheckInGeofenceEnabled:z.boolean(),
  customerCheckInGeofenceRadiusMeters:radius,
}).strict().superRefine((v,c)=>{
  if(v.customerCheckInGeofenceEnabled&&v.customerCheckInGeofenceRadiusMeters===undefined){
    c.addIssue({code:"custom",message:"Customer check-in radius is required when enabled."});
  }
});
