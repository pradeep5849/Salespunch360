import {authenticateMobileSalesToken,mobileBootstrap,mobileFieldWorkEnabled} from '@/lib/mobile/auth';import {mobileAttendanceAction} from '@/lib/mobile/attendance';import {mobileAttendanceSchema} from '@/lib/mobile/validation';import {mobileBranchFailure,mobileJson,mobileUnauthorized,mobileUnexpected} from '@/lib/mobile/http';
const conflicts=new Set(['ATTENDANCE_DISABLED','ALREADY_OPEN','NO_OPEN_ATTENDANCE','GPS_REQUIRED','CAPTURE_TIME_INVALID','GEOFENCE_REQUIRED','OUTSIDE_RADIUS','INSUFFICIENT_ACCURACY','SUBSCRIPTION_REQUIRED']);
export function mobileAttendanceFailure(error:unknown){const expected=mobileUnauthorized(error)??mobileBranchFailure(error);if(expected)return expected;if(error instanceof SyntaxError)return mobileJson({error:'INVALID_INPUT'},400);const code=error instanceof Error?error.message:'';if(code==='MOBILE_FORBIDDEN')return mobileJson({error:'FORBIDDEN'},403);if(conflicts.has(code))return mobileJson({error:code},409);return mobileUnexpected('MOBILE_ATTENDANCE',error)}
export async function GET(request:Request){try{const user=await authenticateMobileSalesToken(request.headers.get('authorization'));if(!mobileFieldWorkEnabled(user))return mobileJson({error:'FORBIDDEN'},403);return mobileJson((await mobileBootstrap(user)).attendance)}catch(error){return mobileAttendanceFailure(error)}}
export async function POST(request: Request) {
  try {
    const user = await authenticateMobileSalesToken(request.headers.get('authorization'));
    const parsed = mobileAttendanceSchema.safeParse(await request.json());
    if (!parsed.success) {
      const [field, detail] = parsed.error.issues[0].path;
      const error = field === 'branchId' ? 'SELECT_VALID_BRANCH'
        : field === 'location' ? (detail === 'capturedAt' ? 'INVALID_CAPTURE_TIME_RETRY_LOCATION' : 'INVALID_LOCATION_RETRY_GPS')
        : 'INVALID_ATTENDANCE_REQUEST';
      return mobileJson({error}, 400);
    }
    const {action, location, branchId} = parsed.data;
    const attendance = await mobileAttendanceAction(user, action, location, branchId);
    return mobileJson({attendance});
  } catch (error) {
    return mobileAttendanceFailure(error);
  }
}
