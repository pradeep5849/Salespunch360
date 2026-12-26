"use server";
import {revalidatePath} from "next/cache";
import {ZodError} from "zod";
import {mutationGuard} from "@/lib/security/request";
import {
  updateCustomerGeofenceSettings,
  updateGeofenceSettings,
  updateOfficeGeofenceSettings,
  updateOfficeLocationSettings,
} from "@/lib/geofence/service";

function formatGeofenceError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    return error.issues[0]?.message || fallback;
  }
  const code = error instanceof Error ? error.message : "";
  if (code === "OFFICE_LOCATION_REQUIRED") {
    return "Capture and save the office location first before enabling office geofence.";
  }
  if (code === "RATE_LIMITED") return "Too many attempts. Please wait a minute and retry.";
  if (code === "NOT_AUTHORIZED" || code === "Not authorized") return "You do not have permission to update operational settings.";
  return fallback;
}

export async function updateGeofenceAction(formData:FormData){
  await mutationGuard("geofence-settings",20);
  await updateGeofenceSettings({
    attendanceGeofenceEnabled:formData.get("attendanceGeofenceEnabled")==="on",
    attendanceReferenceLatitude:formData.get("attendanceReferenceLatitude"),
    attendanceReferenceLongitude:formData.get("attendanceReferenceLongitude"),
    attendanceGeofenceRadiusMeters:formData.get("attendanceGeofenceRadiusMeters"),
    customerCheckInGeofenceEnabled:formData.get("customerCheckInGeofenceEnabled")==="on",
    customerCheckInGeofenceRadiusMeters:formData.get("customerCheckInGeofenceRadiusMeters"),
  });
  revalidatePath("/workspace/settings");
  revalidatePath("/workspace/attendance");
  revalidatePath("/workspace");
}

export async function updateOfficeGeofenceAction(input: { attendanceGeofenceEnabled: boolean; attendanceGeofenceRadiusMeters?: number | string | null }) {
  try {
    await mutationGuard("geofence-settings", 20);
    const saved = await updateOfficeGeofenceSettings({
      attendanceGeofenceEnabled: input.attendanceGeofenceEnabled,
      attendanceGeofenceRadiusMeters: input.attendanceGeofenceRadiusMeters ?? undefined,
    });
    revalidatePath("/workspace/settings");
    revalidatePath("/workspace/attendance");
    revalidatePath("/workspace");
    return {
      ok: true as const,
      attendanceGeofenceEnabled: saved.attendanceGeofenceEnabled,
      attendanceGeofenceRadiusMeters: saved.attendanceGeofenceRadiusMeters,
    };
  } catch (error) {
    return {
      ok: false as const,
      error: formatGeofenceError(error, "Office geofence settings could not be saved."),
    };
  }
}

export async function updateOfficeLocationAction(input: { attendanceReferenceLatitude: number; attendanceReferenceLongitude: number }) {
  try {
    await mutationGuard("geofence-settings", 20);
    const saved = await updateOfficeLocationSettings(input);
    revalidatePath("/workspace/settings");
    revalidatePath("/workspace/attendance");
    revalidatePath("/workspace");
    return {
      ok: true as const,
      attendanceReferenceLatitude: saved.attendanceReferenceLatitude,
      attendanceReferenceLongitude: saved.attendanceReferenceLongitude,
    };
  } catch (error) {
    return {
      ok: false as const,
      error: formatGeofenceError(error, "Office location could not be saved."),
    };
  }
}

export async function updateCustomerGeofenceAction(input: { customerCheckInGeofenceEnabled: boolean; customerCheckInGeofenceRadiusMeters?: number | string | null }) {
  try {
    await mutationGuard("geofence-settings", 20);
    const saved = await updateCustomerGeofenceSettings({
      customerCheckInGeofenceEnabled: input.customerCheckInGeofenceEnabled,
      customerCheckInGeofenceRadiusMeters: input.customerCheckInGeofenceRadiusMeters ?? undefined,
    });
    revalidatePath("/workspace/settings");
    revalidatePath("/workspace/check-ins");
    revalidatePath("/workspace");
    return {
      ok: true as const,
      customerCheckInGeofenceEnabled: saved.customerCheckInGeofenceEnabled,
      customerCheckInGeofenceRadiusMeters: saved.customerCheckInGeofenceRadiusMeters,
    };
  } catch (error) {
    return {
      ok: false as const,
      error: formatGeofenceError(error, "Customer check-in geofence settings could not be saved."),
    };
  }
}
