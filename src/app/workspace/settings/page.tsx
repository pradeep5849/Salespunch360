import Link from "next/link";
import type { Metadata } from "next";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { OperationalSettingsClient } from "@/components/workspace/operational-settings-client";
import { getCompanyOperations } from "@/lib/attendance/service";
import { getGeofenceSettings } from "@/lib/geofence/service";
import { companyTravelSettings } from "@/lib/travel/service";

export const metadata: Metadata = { title: "Operational settings" };

export default async function SettingsPage() {
  const [settings, geofence, travel] = await Promise.all([
    getCompanyOperations(),
    getGeofenceSettings(),
    companyTravelSettings(),
  ]);
  if (!settings) return null;
  return (
    <main className="settings-shell">
      <section className="settings-content">
        <WorkspacePageHeader title="Operational Settings" backHref="/workspace" />
        <p className="muted">Control attendance, location collection, geofencing, and travel allowance.</p>
        <OperationalSettingsClient
          initial={{
            attendanceEnabled: settings.attendanceEnabled,
            gpsTrackingEnabled: settings.gpsTrackingEnabled,
            checkoutRequiredBeforeNextCheckIn: settings.checkoutRequiredBeforeNextCheckIn,
            attendanceGeofenceEnabled: geofence?.attendanceGeofenceEnabled ?? false,
            attendanceReferenceLatitude: geofence?.attendanceReferenceLatitude ?? null,
            attendanceReferenceLongitude: geofence?.attendanceReferenceLongitude ?? null,
            attendanceGeofenceRadiusMeters: geofence?.attendanceGeofenceRadiusMeters ?? null,
            customerCheckInGeofenceEnabled: geofence?.customerCheckInGeofenceEnabled ?? false,
            customerCheckInGeofenceRadiusMeters: geofence?.customerCheckInGeofenceRadiusMeters ?? null,
            travelRatePerKm: travel?.travelRatePerKm?.toString() ?? null,
          }}
        />
        <section className="settings-card">
          <h2>Privacy Preferences</h2>
          <p className="muted">Manage your optional analytics and attribution preferences without affecting essential workspace security.</p>
          <Link className="primary-button" href="/privacy">Manage Privacy Preferences</Link>
        </section>
        <p className="privacy-note">Visit check-in and checkout always require current GPS, independently of continuous GPS Tracking.</p>
      </section>
    </main>
  );
}
