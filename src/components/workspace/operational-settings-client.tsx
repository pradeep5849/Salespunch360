"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOperationsSettingsAction } from "@/app/actions/attendance";
import {
  updateCustomerGeofenceAction,
  updateOfficeGeofenceAction,
  updateOfficeLocationAction,
} from "@/app/actions/geofence";
import { updateCompanyTravelRateLockedAction } from "@/app/actions/travel";

export type InitialOperationalSettings = {
  attendanceEnabled: boolean;
  gpsTrackingEnabled: boolean;
  checkoutRequiredBeforeNextCheckIn: boolean;
  attendanceGeofenceEnabled: boolean;
  attendanceReferenceLatitude: number | null;
  attendanceReferenceLongitude: number | null;
  attendanceGeofenceRadiusMeters: number | null;
  customerCheckInGeofenceEnabled: boolean;
  customerCheckInGeofenceRadiusMeters: number | null;
  travelRatePerKm: string | null;
};

type BannerState = { kind: "success" | "error"; text: string } | null;

function StatusBanner({ banner }: { banner: BannerState }) {
  if (!banner) return null;
  const ok = banner.kind === "success";
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live={ok ? "polite" : "assertive"}
      style={{
        padding: "10px 12px",
        borderRadius: 10,
        fontSize: "0.9rem",
        fontWeight: 500,
        background: ok ? "#ecfdf5" : "#fef2f2",
        color: ok ? "#065f46" : "#991b1b",
        border: `1px solid ${ok ? "#a7f3d0" : "#fecaca"}`,
        marginTop: 8,
      }}
    >
      {banner.text}
    </div>
  );
}

/**
 * Reusable locked numeric setting row:
 * - Saved value is locked (read-only) by default.
 * - Clicking Edit unlocks the input and shows Save / Cancel.
 * - Cancel restores the previous confirmed value.
 * - Re-locks automatically after confirmed backend save.
 */
function LockedNumericSetting({
  label,
  unit,
  savedValue,
  defaultUnconfiguredValue,
  min,
  max,
  step,
  placeholder,
  saving,
  onSave,
}: {
  label: string;
  unit: string;
  savedValue: string | null;
  defaultUnconfiguredValue?: string;
  min: number;
  max: number;
  step: string;
  placeholder: string;
  saving: boolean;
  onSave: (value: string) => Promise<boolean>;
}) {
  const initialDisplay = savedValue ?? defaultUnconfiguredValue ?? "";
  const isConfigured = savedValue !== null && savedValue !== "";
  const [editing, setEditing] = useState(!isConfigured);
  const [draft, setDraft] = useState(initialDisplay);

  const handleEdit = () => {
    setDraft(savedValue ?? defaultUnconfiguredValue ?? "");
    setEditing(true);
  };

  const handleCancel = () => {
    setDraft(savedValue ?? defaultUnconfiguredValue ?? "");
    setEditing(false);
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) {
      setEditing(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600, fontSize: "0.92rem" }}>{label}</span>
        {!editing && (
          <button
            type="button"
            className="btn-secondary"
            onClick={handleEdit}
            disabled={saving}
            style={{ padding: "5px 12px", fontSize: "0.85rem" }}
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={draft}
            placeholder={placeholder}
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            style={{ flex: "1 1 160px", maxWidth: 240 }}
          />
          <span className="muted" style={{ fontSize: "0.85rem" }}>{unit}</span>
          <button
            type="button"
            className="primary-button"
            onClick={handleSave}
            disabled={saving || draft.trim() === ""}
            style={{ padding: "7px 14px" }}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {isConfigured && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCancel}
              disabled={saving}
              style={{ padding: "7px 14px" }}
            >
              Cancel
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "9px 12px",
            borderRadius: 10,
            background: "#f8fafc",
            border: "1px solid #cbd5e1",
          }}
        >
          <span style={{ fontWeight: 600 }}>
            {savedValue} {unit}
          </span>
          <span className="muted" style={{ fontSize: "0.8rem" }}>Locked</span>
        </div>
      )}
    </div>
  );
}

export function OperationalSettingsClient({ initial }: { initial: InitialOperationalSettings }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Field Operations
  const [savedOps, setSavedOps] = useState({
    attendanceEnabled: initial.attendanceEnabled,
    gpsTrackingEnabled: initial.gpsTrackingEnabled,
    checkoutRequiredBeforeNextCheckIn: initial.checkoutRequiredBeforeNextCheckIn,
  });
  const [ops, setOps] = useState(savedOps);
  const [opsSaving, setOpsSaving] = useState(false);
  const [opsBanner, setOpsBanner] = useState<BannerState>(null);
  const opsDirty =
    ops.attendanceEnabled !== savedOps.attendanceEnabled ||
    ops.gpsTrackingEnabled !== savedOps.gpsTrackingEnabled ||
    ops.checkoutRequiredBeforeNextCheckIn !== savedOps.checkoutRequiredBeforeNextCheckIn;

  // 10A Office Attendance Geofence
  const [officeEnabled, setOfficeEnabled] = useState(initial.attendanceGeofenceEnabled);
  const [officeRadius, setOfficeRadius] = useState<number | null>(initial.attendanceGeofenceRadiusMeters);
  const [officeSaving, setOfficeSaving] = useState(false);
  const [officeBanner, setOfficeBanner] = useState<BannerState>(null);

  // 10B Office Latitude & Longitude (capture-only, no manual typing)
  const [savedCoords, setSavedCoords] = useState<{ lat: number; lng: number } | null>(
    initial.attendanceReferenceLatitude != null && initial.attendanceReferenceLongitude != null
      ? { lat: initial.attendanceReferenceLatitude, lng: initial.attendanceReferenceLongitude }
      : null,
  );
  const [editingLocation, setEditingLocation] = useState(savedCoords === null);
  const [capturedCoords, setCapturedCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationSaving, setLocationSaving] = useState(false);
  const [locationBanner, setLocationBanner] = useState<BannerState>(null);

  // 10C Customer Check-in Geofence (independent of Office Geofence)
  const [customerEnabled, setCustomerEnabled] = useState(initial.customerCheckInGeofenceEnabled);
  const [customerRadius, setCustomerRadius] = useState<number | null>(initial.customerCheckInGeofenceRadiusMeters);
  const [customerSaving, setCustomerSaving] = useState(false);
  const [customerBanner, setCustomerBanner] = useState<BannerState>(null);

  // 10D Travel Allowance
  const [travelRate, setTravelRate] = useState<string | null>(initial.travelRatePerKm);
  const [travelSaving, setTravelSaving] = useState(false);
  const [travelBanner, setTravelBanner] = useState<BannerState>(null);

  const handleSaveOps = async () => {
    if (opsSaving) return;
    setOpsSaving(true);
    setOpsBanner(null);
    const res = await updateOperationsSettingsAction(ops);
    setOpsSaving(false);
    if (res.ok) {
      const next = {
        attendanceEnabled: res.attendanceEnabled,
        gpsTrackingEnabled: res.gpsTrackingEnabled,
        checkoutRequiredBeforeNextCheckIn: res.checkoutRequiredBeforeNextCheckIn,
      };
      setSavedOps(next);
      setOps(next);
      setOpsBanner({ kind: "success", text: "Settings saved successfully." });
      startTransition(() => router.refresh());
    } else {
      setOps(savedOps);
      setOpsBanner({ kind: "error", text: res.error });
    }
  };

  const handleToggleOfficeGeofence = async (nextEnabled: boolean) => {
    if (officeSaving) return;
    const effectiveRadius = officeRadius ?? 50;
    setOfficeSaving(true);
    setOfficeBanner(null);
    const res = await updateOfficeGeofenceAction({
      attendanceGeofenceEnabled: nextEnabled,
      attendanceGeofenceRadiusMeters: effectiveRadius,
    });
    setOfficeSaving(false);
    if (res.ok) {
      setOfficeEnabled(res.attendanceGeofenceEnabled);
      setOfficeRadius(res.attendanceGeofenceRadiusMeters ?? effectiveRadius);
      setOfficeBanner({
        kind: "success",
        text: res.attendanceGeofenceEnabled
          ? "Office geofence enabled successfully."
          : "Office geofence disabled successfully.",
      });
      startTransition(() => router.refresh());
    } else {
      setOfficeBanner({ kind: "error", text: res.error });
    }
  };

  const handleSaveOfficeRadius = async (value: string): Promise<boolean> => {
    if (officeSaving) return false;
    setOfficeSaving(true);
    setOfficeBanner(null);
    const res = await updateOfficeGeofenceAction({
      attendanceGeofenceEnabled: officeEnabled,
      attendanceGeofenceRadiusMeters: Number(value),
    });
    setOfficeSaving(false);
    if (res.ok) {
      setOfficeEnabled(res.attendanceGeofenceEnabled);
      setOfficeRadius(res.attendanceGeofenceRadiusMeters ?? Number(value));
      setOfficeBanner({ kind: "success", text: "Office geofence radius saved successfully." });
      startTransition(() => router.refresh());
      return true;
    }
    setOfficeBanner({ kind: "error", text: res.error });
    return false;
  };

  const handleLoadCurrentLocation = () => {
    if (locating || locationSaving) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationBanner({ kind: "error", text: "Location services are not supported in this browser." });
      return;
    }
    setLocating(true);
    setLocationBanner(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setCapturedCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          accuracy: Math.round(position.coords.accuracy),
        });
        setLocationBanner({
          kind: "success",
          text: "Current GPS coordinates captured. Click Save Location to confirm.",
        });
      },
      (err) => {
        setLocating(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access in your browser and retry."
            : err.code === err.TIMEOUT
              ? "Location capture timed out. Move to an open area and retry."
              : "Unable to capture current GPS location. Previous saved location is unchanged.";
        setLocationBanner({ kind: "error", text: msg });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const handleSaveOfficeLocation = async () => {
    if (!capturedCoords || locationSaving) return;
    setLocationSaving(true);
    setLocationBanner(null);
    const res = await updateOfficeLocationAction({
      attendanceReferenceLatitude: capturedCoords.lat,
      attendanceReferenceLongitude: capturedCoords.lng,
    });
    setLocationSaving(false);
    if (res.ok && res.attendanceReferenceLatitude != null && res.attendanceReferenceLongitude != null) {
      setSavedCoords({
        lat: res.attendanceReferenceLatitude,
        lng: res.attendanceReferenceLongitude,
      });
      setCapturedCoords(null);
      setEditingLocation(false);
      setLocationBanner({ kind: "success", text: "Office location saved successfully." });
      startTransition(() => router.refresh());
    } else if (!res.ok) {
      setLocationBanner({ kind: "error", text: res.error });
    }
  };

  const handleToggleCustomerGeofence = async (nextEnabled: boolean) => {
    if (customerSaving) return;
    const effectiveRadius = customerRadius ?? 50;
    setCustomerSaving(true);
    setCustomerBanner(null);
    const res = await updateCustomerGeofenceAction({
      customerCheckInGeofenceEnabled: nextEnabled,
      customerCheckInGeofenceRadiusMeters: effectiveRadius,
    });
    setCustomerSaving(false);
    if (res.ok) {
      setCustomerEnabled(res.customerCheckInGeofenceEnabled);
      setCustomerRadius(res.customerCheckInGeofenceRadiusMeters ?? effectiveRadius);
      setCustomerBanner({
        kind: "success",
        text: res.customerCheckInGeofenceEnabled
          ? "Customer geofence enabled successfully."
          : "Customer geofence disabled successfully.",
      });
      startTransition(() => router.refresh());
    } else {
      setCustomerBanner({ kind: "error", text: res.error });
    }
  };

  const handleSaveCustomerRadius = async (value: string): Promise<boolean> => {
    if (customerSaving) return false;
    setCustomerSaving(true);
    setCustomerBanner(null);
    const res = await updateCustomerGeofenceAction({
      customerCheckInGeofenceEnabled: customerEnabled,
      customerCheckInGeofenceRadiusMeters: Number(value),
    });
    setCustomerSaving(false);
    if (res.ok) {
      setCustomerEnabled(res.customerCheckInGeofenceEnabled);
      setCustomerRadius(res.customerCheckInGeofenceRadiusMeters ?? Number(value));
      setCustomerBanner({ kind: "success", text: "Customer geofence radius saved successfully." });
      startTransition(() => router.refresh());
      return true;
    }
    setCustomerBanner({ kind: "error", text: res.error });
    return false;
  };

  const handleSaveTravelRate = async (value: string): Promise<boolean> => {
    if (travelSaving) return false;
    setTravelSaving(true);
    setTravelBanner(null);
    const res = await updateCompanyTravelRateLockedAction(value);
    setTravelSaving(false);
    if (res.ok) {
      setTravelRate(res.travelRatePerKm);
      setTravelBanner({ kind: "success", text: "Travel allowance updated successfully." });
      startTransition(() => router.refresh());
      return true;
    }
    setTravelBanner({ kind: "error", text: res.error });
    return false;
  };

  return (
    <>
      {/* 1. Field Operations */}
      <section className="settings-card">
        <h2>Field Operations</h2>
        <label>
          <div>
            <strong>Attendance ({ops.attendanceEnabled ? "ON" : "OFF"})</strong>
            <span>Allow Office Managers, Telecallers, Sales Managers and Sales Employees to mark attendance.</span>
          </div>
          <input
            type="checkbox"
            checked={ops.attendanceEnabled}
            disabled={opsSaving}
            onChange={(e) => {
              setOps((prev) => ({ ...prev, attendanceEnabled: e.target.checked }));
              setOpsBanner(null);
            }}
          />
        </label>
        <label>
          <div>
            <strong>GPS Tracking ({ops.gpsTrackingEnabled ? "ON" : "OFF"})</strong>
            <span>Collect continuous route points for field staff only while attendance is open.</span>
          </div>
          <input
            type="checkbox"
            checked={ops.gpsTrackingEnabled}
            disabled={opsSaving}
            onChange={(e) => {
              setOps((prev) => ({ ...prev, gpsTrackingEnabled: e.target.checked }));
              setOpsBanner(null);
            }}
          />
        </label>
        <label>
          <div>
            <strong>Checkout required ({ops.checkoutRequiredBeforeNextCheckIn ? "ON" : "OFF"})</strong>
            <span>Require employees to finish a customer visit before another check-in.</span>
          </div>
          <input
            type="checkbox"
            checked={ops.checkoutRequiredBeforeNextCheckIn}
            disabled={opsSaving}
            onChange={(e) => {
              setOps((prev) => ({ ...prev, checkoutRequiredBeforeNextCheckIn: e.target.checked }));
              setOpsBanner(null);
            }}
          />
        </label>
        {opsDirty && (
          <p className="muted" style={{ fontSize: "0.85rem", color: "#92400e" }}>
            You have unsaved Field Operations changes.
          </p>
        )}
        <button
          type="button"
          className="primary-button"
          onClick={handleSaveOps}
          disabled={opsSaving}
        >
          {opsSaving ? "Saving…" : "Save Field Settings"}
        </button>
        <StatusBanner banner={opsBanner} />
      </section>

      {/* 2. Office Location (GPS Capture & Lock — 10B) */}
      <section className="settings-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Office Location</h2>
          {savedCoords && !editingLocation && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setCapturedCoords(null);
                setLocationBanner(null);
                setEditingLocation(true);
              }}
              disabled={locationSaving}
              style={{ padding: "5px 12px", fontSize: "0.85rem" }}
            >
              Edit
            </button>
          )}
        </div>
        <p className="muted">
          Office coordinates are captured directly from your device GPS and locked after saving. Manual entry is disabled to ensure geofence accuracy.
        </p>

        {!editingLocation && savedCoords ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 10,
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
            }}
          >
            <div>
              <small className="muted">Latitude (Locked)</small>
              <div style={{ fontWeight: 600 }}>{savedCoords.lat.toFixed(6)}</div>
            </div>
            <div>
              <small className="muted">Longitude (Locked)</small>
              <div style={{ fontWeight: 600 }}>{savedCoords.lng.toFixed(6)}</div>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {savedCoords && (
              <p className="muted" style={{ fontSize: "0.85rem" }}>
                Current saved location: {savedCoords.lat.toFixed(6)}, {savedCoords.lng.toFixed(6)}
              </p>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleLoadCurrentLocation}
                disabled={locating || locationSaving}
              >
                {locating ? "Capturing GPS…" : "Load Current Location"}
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleSaveOfficeLocation}
                disabled={!capturedCoords || locationSaving || locating}
              >
                {locationSaving ? "Saving…" : "Save Location"}
              </button>
              {savedCoords && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setCapturedCoords(null);
                    setEditingLocation(false);
                    setLocationBanner(null);
                  }}
                  disabled={locationSaving || locating}
                >
                  Cancel
                </button>
              )}
            </div>
            {capturedCoords && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                }}
              >
                <div>
                  <small className="muted">Captured Latitude</small>
                  <div style={{ fontWeight: 600 }}>{capturedCoords.lat.toFixed(6)}</div>
                </div>
                <div>
                  <small className="muted">Captured Longitude</small>
                  <div style={{ fontWeight: 600 }}>{capturedCoords.lng.toFixed(6)}</div>
                </div>
              </div>
            )}
          </div>
        )}
        <StatusBanner banner={locationBanner} />
      </section>

      {/* 3. Office Attendance Geofence (10A) */}
      <section className="settings-card">
        <h2>Office Attendance Geofence</h2>
        <p className="muted">
          Office Managers and Telecallers must be within the configured radius of the saved office location. Field staff are exempt. Radius must be 10–100000 metres.
        </p>
        <label>
          <div>
            <strong>Office clock-in and clock-out geofence ({officeEnabled ? "ON" : "OFF"})</strong>
            <span>Enforce office geofence for Office Managers and Telecallers.</span>
          </div>
          <input
            type="checkbox"
            checked={officeEnabled}
            disabled={officeSaving}
            onChange={(e) => handleToggleOfficeGeofence(e.target.checked)}
          />
        </label>
        <LockedNumericSetting
          label="Office geofence radius"
          unit="metres"
          savedValue={officeRadius != null ? String(officeRadius) : null}
          defaultUnconfiguredValue="50"
          min={10}
          max={100000}
          step="1"
          placeholder="50"
          saving={officeSaving}
          onSave={handleSaveOfficeRadius}
        />
        <StatusBanner banner={officeBanner} />
      </section>

      {/* 4. Customer Check-in Geofence (10C — Independent of Office Geofence) */}
      <section className="settings-card">
        <h2>Customer Check-in Geofence</h2>
        <p className="muted">
          Works independently of Office Attendance Geofence. Centers come from each Customer’s protected reference coordinates. Radius must be 10–100000 metres.
        </p>
        <label>
          <div>
            <strong>Customer check-in geofence ({customerEnabled ? "ON" : "OFF"})</strong>
            <span>Require field staff to be within radius when checking in at a customer.</span>
          </div>
          <input
            type="checkbox"
            checked={customerEnabled}
            disabled={customerSaving}
            onChange={(e) => handleToggleCustomerGeofence(e.target.checked)}
          />
        </label>
        <LockedNumericSetting
          label="Customer check-in radius"
          unit="metres"
          savedValue={customerRadius != null ? String(customerRadius) : null}
          defaultUnconfiguredValue="50"
          min={10}
          max={100000}
          step="1"
          placeholder="50"
          saving={customerSaving}
          onSave={handleSaveCustomerRadius}
        />
        <StatusBanner banner={customerBanner} />
      </section>

      {/* 5. Travel Allowance (10D) */}
      <section className="settings-card">
        <h2>Travel Allowance</h2>
        <p className="muted">
          Default company travel rate per kilometre. Individual employees can use this rate or their own custom rate from Employee Details.
        </p>
        <LockedNumericSetting
          label="Default travel rate"
          unit="₹ / km"
          savedValue={travelRate}
          min={0}
          max={100000}
          step="0.01"
          placeholder="Enter rate per km"
          saving={travelSaving}
          onSave={handleSaveTravelRate}
        />
        <StatusBanner banner={travelBanner} />
      </section>
    </>
  );
}
