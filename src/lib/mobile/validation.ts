import {z} from 'zod';
import {credentialPasswordSchema} from '@/lib/auth/validation';
import {attendanceLocationSchema,coordinateSchema} from '@/lib/attendance/validation';
export const mobileLoginSchema=z.object({identifier:z.string().trim().min(3).max(254),password:credentialPasswordSchema,rememberMe:z.boolean().prefault(false),deviceId:z.string().guid(),deviceName:z.string().trim().min(1).max(160).optional()}).strict();
export const mobilePasswordSchema=z.object({currentPassword:z.string().min(1).max(200),newPassword:z.string().min(12).max(200).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/),confirmPassword:z.string().min(1).max(200)}).strict().refine(v=>v.newPassword===v.confirmPassword,{path:['confirmPassword'],message:'Passwords do not match'});
// Play 0.9.62 encodes default nulls on its shared location DTO. Only GPS
// uploads may carry an actual point ID. Keep the Web and batch contracts strict.
const attendanceFix = attendanceLocationSchema.extend({
  accuracyMeters: coordinateSchema.shape.accuracyMeters.nullable().transform(value => value ?? undefined),
  clientPointId: z.null().optional(),
}).transform(({latitude, longitude, accuracyMeters, capturedAt}) =>
  ({latitude, longitude, accuracyMeters, capturedAt}));

export const mobileAttendanceSchema = z.object({
  action: z.enum(['START', 'END']),
  location: attendanceFix.nullish().transform(value => value ?? undefined),
  branchId: z.string().guid().nullish().transform(value => value ?? undefined),
}).strict();
export const mobilePointSchema=coordinateSchema.extend({clientPointId:z.string().guid(),capturedAt:z.string().datetime({offset:true}).transform(v=>new Date(v))}).strict();