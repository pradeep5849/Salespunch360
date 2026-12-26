package com.salespunch360.mobile.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.CompanyViewModel
import com.salespunch360.mobile.data.*
import com.salespunch360.mobile.location.currentDeviceLocation
import com.salespunch360.mobile.location.locationFailureMessage
import java.util.Locale
import kotlinx.coroutines.launch

@Composable
private fun SettingsStatusBanner(message: String?, isError: Boolean) {
 if (message.isNullOrBlank()) return
 Surface(
  modifier = Modifier.fillMaxWidth(),
  shape = RoundedCornerShape(12.dp),
  color = if (isError) Color(0xFFFEF2F2) else Color(0xFFECFDF5),
  border = BorderStroke(1.dp, if (isError) Color(0xFFFECACA) else Color(0xFFA7F3D0)),
 ) {
  Text(
   text = message,
   color = if (isError) Color(0xFF991B1B) else Color(0xFF065F46),
   style = MaterialTheme.typography.bodySmall,
   fontWeight = FontWeight.Medium,
   modifier = Modifier.padding(12.dp),
  )
 }
}

/**
 * Reusable locked numeric setting row:
 * - Saved value is locked (read-only) by default.
 * - Edit unlocks the input and shows Save and Cancel.
 * - Cancel restores the previous saved value.
 * - Locks again after confirmed save.
 */
@Composable
private fun LockedNumberSettingRow(
 label: String,
 unit: String,
 savedValue: String?,
 defaultUnconfiguredValue: String? = null,
 allowDecimal: Boolean = false,
 saving: Boolean,
 onSave: (String, (Boolean) -> Unit) -> Unit,
) {
 val isConfigured = !savedValue.isNullOrBlank()
 var editing by remember(savedValue) { mutableStateOf(!isConfigured) }
 var draft by remember(savedValue) { mutableStateOf(savedValue ?: defaultUnconfiguredValue.orEmpty()) }

 Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
  Row(
   Modifier.fillMaxWidth(),
   horizontalArrangement = Arrangement.SpaceBetween,
   verticalAlignment = Alignment.CenterVertically,
  ) {
   Text(label, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = SalesInk)
   if (!editing) {
    TextButton(
     onClick = {
      draft = savedValue ?: defaultUnconfiguredValue.orEmpty()
      editing = true
     },
     enabled = !saving,
    ) { Text("Edit") }
   }
  }
  if (!editing && isConfigured) {
   Surface(
    modifier = Modifier.fillMaxWidth(),
    shape = RoundedCornerShape(10.dp),
    color = SalesPale,
    border = BorderStroke(1.dp, SalesLine),
   ) {
    Row(
     Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
     horizontalArrangement = Arrangement.SpaceBetween,
     verticalAlignment = Alignment.CenterVertically,
    ) {
     Text("$savedValue $unit", fontWeight = FontWeight.SemiBold, color = SalesInk)
     Text("Locked", style = MaterialTheme.typography.labelSmall, color = SalesMuted)
    }
   }
  } else {
   OutlinedTextField(
    value = draft,
    onValueChange = { raw ->
     draft = if (allowDecimal) raw.filter { ch -> ch.isDigit() || ch == '.' } else raw.filter(Char::isDigit)
    },
    label = { Text("$label ($unit)") },
    singleLine = true,
    enabled = !saving,
    modifier = Modifier.fillMaxWidth(),
   )
   Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Button(
     onClick = {
      onSave(draft) { ok -> if (ok) editing = false }
     },
     enabled = !saving && draft.isNotBlank(),
     modifier = Modifier.weight(1f),
    ) { Text(if (saving) "Saving…" else "Save") }
    if (isConfigured) {
     OutlinedButton(
      onClick = {
       draft = savedValue.orEmpty()
       editing = false
      },
      enabled = !saving,
      modifier = Modifier.weight(1f),
     ) { Text("Cancel") }
    }
   }
  }
 }
}

/**
 * Reusable Office Latitude & Longitude capture & lock section (C10B).
 * Workflow: Edit -> Load Current Location -> Capture GPS -> Save Location -> Lock.
 * Manual coordinate typing is never permitted.
 */
@Composable
private fun OfficeLocationCaptureSection(
 savedLat: Double?,
 savedLng: Double?,
 saving: Boolean,
 onSaveLocation: (Double, Double, (Boolean) -> Unit) -> Unit,
) {
 val context = LocalContext.current
 val scope = rememberCoroutineScope()
 val hasSaved = savedLat != null && savedLng != null
 var editing by remember(savedLat, savedLng) { mutableStateOf(!hasSaved) }
 var capturedLat by remember(savedLat, savedLng) { mutableStateOf<Double?>(null) }
 var capturedLng by remember(savedLat, savedLng) { mutableStateOf<Double?>(null) }
 var locating by remember { mutableStateOf(false) }
 var localStatus by remember { mutableStateOf<String?>(null) }
 var localIsError by remember { mutableStateOf(false) }

 fun captureGps() {
  if (locating || saving) return
  scope.launch {
   locating = true
   localStatus = null
   localIsError = false
   try {
    val loc = currentDeviceLocation(context)
    capturedLat = loc.latitude
    capturedLng = loc.longitude
    localStatus = "GPS coordinates captured. Tap Save Location to confirm."
    localIsError = false
   } catch (error: Throwable) {
    localStatus = locationFailureMessage(error)
    localIsError = true
   } finally {
    locating = false
   }
  }
 }

 val permissionLauncher = rememberLauncherForActivityResult(
  ActivityResultContracts.RequestPermission(),
 ) { granted ->
  if (granted) {
   captureGps()
  } else {
   localStatus = "Location permission was denied. Previous saved location is unchanged."
   localIsError = true
  }
 }

 fun requestAndCapture() {
  val granted = ContextCompat.checkSelfPermission(
   context,
   Manifest.permission.ACCESS_FINE_LOCATION,
  ) == PackageManager.PERMISSION_GRANTED
  if (granted) {
   captureGps()
  } else {
   permissionLauncher.launch(Manifest.permission.ACCESS_FINE_LOCATION)
  }
 }

 Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
  Row(
   Modifier.fillMaxWidth(),
   horizontalArrangement = Arrangement.SpaceBetween,
   verticalAlignment = Alignment.CenterVertically,
  ) {
   Text("Office Coordinates", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, color = SalesInk)
   if (hasSaved && !editing) {
    TextButton(
     onClick = {
      capturedLat = null
      capturedLng = null
      localStatus = null
      editing = true
     },
     enabled = !saving && !locating,
    ) { Text("Edit") }
   }
  }
  Text(
   "Captured directly from device GPS and locked after saving. Manual typing is disabled.",
   style = MaterialTheme.typography.bodySmall,
   color = SalesMuted,
  )

  if (hasSaved && !editing) {
   Surface(
    modifier = Modifier.fillMaxWidth(),
    shape = RoundedCornerShape(10.dp),
    color = SalesPale,
    border = BorderStroke(1.dp, SalesLine),
   ) {
    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
     Text(
      "Latitude: ${String.format(Locale.US, "%.6f", savedLat)}",
      fontWeight = FontWeight.SemiBold,
      color = SalesInk,
     )
     Text(
      "Longitude: ${String.format(Locale.US, "%.6f", savedLng)}",
      fontWeight = FontWeight.SemiBold,
      color = SalesInk,
     )
     Text("Locked", style = MaterialTheme.typography.labelSmall, color = SalesMuted)
    }
   }
  } else {
   if (hasSaved) {
    Text(
     "Current saved: ${String.format(Locale.US, "%.6f", savedLat)}, ${String.format(Locale.US, "%.6f", savedLng)}",
     style = MaterialTheme.typography.bodySmall,
     color = SalesMuted,
    )
   }
   OutlinedButton(
    onClick = { requestAndCapture() },
    enabled = !locating && !saving,
    modifier = Modifier.fillMaxWidth(),
   ) {
    Text(if (locating) "Capturing GPS…" else "Load Current Location")
   }
   if (capturedLat != null && capturedLng != null) {
    Surface(
     modifier = Modifier.fillMaxWidth(),
     shape = RoundedCornerShape(10.dp),
     color = Color(0xFFEFF6FF),
     border = BorderStroke(1.dp, Color(0xFFBFDBFE)),
    ) {
     Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
      Text("Captured Latitude: ${String.format(Locale.US, "%.6f", capturedLat)}", fontWeight = FontWeight.SemiBold, color = SalesInk)
      Text("Captured Longitude: ${String.format(Locale.US, "%.6f", capturedLng)}", fontWeight = FontWeight.SemiBold, color = SalesInk)
     }
    }
   }
   Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Button(
     onClick = {
      val lat = capturedLat ?: return@Button
      val lng = capturedLng ?: return@Button
      onSaveLocation(lat, lng) { ok ->
       if (ok) {
        capturedLat = null
        capturedLng = null
        localStatus = null
        editing = false
       }
      }
     },
     enabled = capturedLat != null && capturedLng != null && !saving && !locating,
     modifier = Modifier.weight(1f),
    ) { Text(if (saving) "Saving…" else "Save Location") }
    if (hasSaved) {
     OutlinedButton(
      onClick = {
       capturedLat = null
       capturedLng = null
       localStatus = null
       editing = false
      },
      enabled = !saving && !locating,
      modifier = Modifier.weight(1f),
     ) { Text("Cancel") }
    }
   }
  }
  SettingsStatusBanner(localStatus, localIsError)
 }
}

@Composable
fun SettingsScreen(vm: CompanyViewModel = viewModel()) {
 LaunchedEffect(Unit) { vm.load() }
 val state = vm.state.collectAsStateWithLifecycle().value
 val c = state.context?.company
 if (state.loading && c == null) {
  LoadingScreen("Loading company settings…")
  return
 }
 if (c == null) {
  RetryScreen(state.message ?: "Settings unavailable.", vm::load)
  return
 }

 var attendance by remember(c) { mutableStateOf(c.attendanceEnabled) }
 var gps by remember(c) { mutableStateOf(c.gpsTrackingEnabled) }
 var checkout by remember(c) { mutableStateOf(c.checkoutRequiredBeforeNextCheckIn) }
 val opsDirty = attendance != c.attendanceEnabled ||
  gps != c.gpsTrackingEnabled ||
  checkout != c.checkoutRequiredBeforeNextCheckIn

 LazyColumn(
  Modifier.fillMaxSize().padding(horizontal = 16.dp),
  contentPadding = PaddingValues(vertical = 14.dp),
  verticalArrangement = Arrangement.spacedBy(12.dp),
 ) {
  item {
   Text("Operational Settings", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
   Text("Same authoritative settings as the Web workspace.", style = MaterialTheme.typography.bodySmall, color = SalesMuted)
  }

  state.message?.let { msg ->
   item { SettingsStatusBanner(msg, state.isError) }
  }

  // 1. Field Operations
  item {
   ContentCard("Field Operations", "Attendance, GPS tracking, and visit flow.") {
    SettingSwitch("Attendance (${if (attendance) "ON" else "OFF"})", attendance, enabled = !state.saving) { attendance = it }
    SettingSwitch("GPS tracking (${if (gps) "ON" else "OFF"})", gps, enabled = !state.saving) { gps = it }
    SettingSwitch("Checkout before next check-in (${if (checkout) "ON" else "OFF"})", checkout, enabled = !state.saving) { checkout = it }
    if (opsDirty) {
     Text("Unsaved changes — tap Save Field Settings to confirm.", style = MaterialTheme.typography.bodySmall, color = Color(0xFF92400E))
    }
    Button(
     onClick = {
      vm.saveOperations(OperationsSettings(attendance, gps, checkout)) { ok ->
       if (!ok) {
        attendance = c.attendanceEnabled
        gps = c.gpsTrackingEnabled
        checkout = c.checkoutRequiredBeforeNextCheckIn
       }
      }
     },
     enabled = !state.saving,
     modifier = Modifier.fillMaxWidth(),
    ) { Text(if (state.saving) "Saving…" else "Save Field Settings") }
   }
  }

  // 2. Office Location (10B)
  item {
   ContentCard("Office Location", "Reference coordinates for office attendance geofence.") {
    OfficeLocationCaptureSection(
     savedLat = c.attendanceReferenceLatitude,
     savedLng = c.attendanceReferenceLongitude,
     saving = state.saving,
     onSaveLocation = { lat, lng, onDone ->
      vm.saveOfficeLocation(OfficeLocationSettings(lat, lng), onDone)
     },
    )
   }
  }

  // 3. Office Attendance Geofence (10A)
  item {
   ContentCard("Office Attendance Geofence", "Office Managers and Telecallers only. Field staff are exempt. Radius: 10–100000 m.") {
    SettingSwitch(
     label = "Office clock-in and clock-out geofence (${if (c.attendanceGeofenceEnabled) "ON" else "OFF"})",
     checked = c.attendanceGeofenceEnabled,
     enabled = !state.saving,
    ) { next ->
     val effectiveRadius = c.attendanceGeofenceRadiusMeters ?: 50
     vm.saveOfficeGeofence(OfficeGeofenceSettings(next, effectiveRadius))
    }
    LockedNumberSettingRow(
     label = "Office geofence radius",
     unit = "m",
     savedValue = c.attendanceGeofenceRadiusMeters?.toString(),
     defaultUnconfiguredValue = "50",
     allowDecimal = false,
     saving = state.saving,
     onSave = { value, onDone ->
      val parsed = value.toIntOrNull()
      if (parsed == null) {
       onDone(false)
      } else {
       vm.saveOfficeGeofence(OfficeGeofenceSettings(c.attendanceGeofenceEnabled, parsed), onDone)
      }
     },
    )
   }
  }

  // 4. Customer Check-in Geofence (10C — Independent)
  item {
   ContentCard("Customer Check-in Geofence", "Works independently of office geofence. Radius: 10–100000 m.") {
    SettingSwitch(
     label = "Customer check-in geofence (${if (c.customerCheckInGeofenceEnabled) "ON" else "OFF"})",
     checked = c.customerCheckInGeofenceEnabled,
     enabled = !state.saving,
    ) { next ->
     val effectiveRadius = c.customerCheckInGeofenceRadiusMeters ?: 50
     vm.saveCustomerGeofence(CustomerGeofenceSettings(next, effectiveRadius))
    }
    LockedNumberSettingRow(
     label = "Customer check-in radius",
     unit = "m",
     savedValue = c.customerCheckInGeofenceRadiusMeters?.toString(),
     defaultUnconfiguredValue = "50",
     allowDecimal = false,
     saving = state.saving,
     onSave = { value, onDone ->
      val parsed = value.toIntOrNull()
      if (parsed == null) {
       onDone(false)
      } else {
       vm.saveCustomerGeofence(CustomerGeofenceSettings(c.customerCheckInGeofenceEnabled, parsed), onDone)
      }
     },
    )
   }
  }

  // 5. Travel Allowance (10D)
  item {
   ContentCard("Travel Allowance", "Default rate for employees using the company travel rate.") {
    LockedNumberSettingRow(
     label = "Default travel rate",
     unit = "₹ / km",
     savedValue = c.travelRatePerKm,
     defaultUnconfiguredValue = null,
     allowDecimal = true,
     saving = state.saving,
     onSave = { value, onDone ->
      val parsed = value.toDoubleOrNull()
      if (parsed == null) {
       onDone(false)
      } else {
       vm.saveTravel(TravelRateSettings(parsed), onDone)
      }
     },
    )
   }
  }

  // 6. Privacy Preferences (C04)
  item {
   ContentCard("Privacy Preferences", "Manage optional analytics and attribution choices.") {
    SettingsPrivacyChoicesSection()
   }
  }
 }
}

@Composable
private fun SettingSwitch(
 label: String,
 checked: Boolean,
 enabled: Boolean = true,
 change: (Boolean) -> Unit,
) {
 Row(
  Modifier.fillMaxWidth(),
  horizontalArrangement = Arrangement.SpaceBetween,
  verticalAlignment = Alignment.CenterVertically,
 ) {
  Text(label, Modifier.weight(1f))
  Switch(checked = checked, onCheckedChange = change, enabled = enabled)
 }
}

@Composable
fun GeofenceScreen(vm: CompanyViewModel = viewModel()) {
 SettingsScreen(vm)
}

@Composable
fun CompanySubscriptionInfoScreen(vm: CompanyViewModel = viewModel()) {
 val state = vm.state.collectAsStateWithLifecycle().value
 val r = state.context
 if (state.loading && r == null) {
  LoadingScreen("Loading subscription…")
  return
 }
 if (r == null) {
  RetryScreen(state.message ?: "Subscription unavailable.", vm::load)
  return
 }
 val c = r.company
 val e = r.entitlement
 LazyColumn(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
  item {
   Text("Subscription", style = MaterialTheme.typography.headlineSmall)
   StatusChip(e.state)
   ContentCard("Sales workspace seats", subscriptionSeatLines(e, c.teamStructure).joinToString("\n"))
  }
  items(r.prices.filter { it.role in visiblePricingRoles(c.teamStructure) && it.period != "MONTHLY" }) { p ->
   ContentCard("${p.role.replace('_', ' ')} · ${p.period.replace('_', ' ')}", "${p.currency} ${p.amount}")
  }
 }
}
