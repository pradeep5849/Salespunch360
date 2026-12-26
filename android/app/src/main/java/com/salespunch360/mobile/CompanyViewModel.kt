package com.salespunch360.mobile

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

object CompanySettingsEvents {
 private val _version = MutableStateFlow(0)
 val version: StateFlow<Int> = _version.asStateFlow()
 fun notifyChanged() { _version.value = _version.value + 1 }
}

data class CompanyState(
 val loading: Boolean = true,
 val saving: Boolean = false,
 val context: CompanyContext? = null,
 val message: String? = null,
 val isError: Boolean = false,
)

class CompanyViewModel(app: Application) : AndroidViewModel(app) {
 private val api = ApiClient(SecureSession(app))
 private val _state = MutableStateFlow(CompanyState())
 val state: StateFlow<CompanyState> = _state

 init { load() }

 fun load() = viewModelScope.launch {
  _state.value = _state.value.copy(loading = true)
  _state.value = try {
   CompanyState(context = api.company(), loading = false)
  } catch (e: Exception) {
   CompanyState(context = _state.value.context, loading = false, message = error(e), isError = true)
  }
 }

 fun clearMessage() { _state.value = _state.value.copy(message = null, isError = false) }

 fun saveOperations(data: OperationsSettings, onResult: (Boolean) -> Unit = {}) =
  save("Settings saved successfully.", onResult) { api.updateOperations(data) }

 fun saveGeofence(data: GeofenceSettings, onResult: (Boolean) -> Unit = {}) =
  save("Geofence settings saved successfully.", onResult) { api.updateGeofence(data) }

 fun saveOfficeGeofence(data: OfficeGeofenceSettings, onResult: (Boolean) -> Unit = {}) =
  save(
   if (data.attendanceGeofenceEnabled) "Office geofence settings saved successfully." else "Office geofence disabled successfully.",
   onResult,
  ) { api.updateOfficeGeofence(data) }

 fun saveOfficeLocation(data: OfficeLocationSettings, onResult: (Boolean) -> Unit = {}) =
  save("Office location saved successfully.", onResult) { api.updateOfficeLocation(data) }

 fun saveCustomerGeofence(data: CustomerGeofenceSettings, onResult: (Boolean) -> Unit = {}) =
  save(
   if (data.customerCheckInGeofenceEnabled) "Customer geofence enabled successfully." else "Customer geofence disabled successfully.",
   onResult,
  ) { api.updateCustomerGeofence(data) }

 fun saveTravel(data: TravelRateSettings, onResult: (Boolean) -> Unit = {}) =
  save("Travel allowance updated successfully.", onResult) { api.updateTravel(data) }

 private fun save(successText: String, onResult: (Boolean) -> Unit, block: suspend () -> CompanyContext) =
  viewModelScope.launch {
   _state.value = _state.value.copy(saving = true, message = null, isError = false)
   try {
    val updated = block()
    _state.value = CompanyState(context = updated, loading = false, saving = false, message = successText, isError = false)
    CompanySettingsEvents.notifyChanged()
    com.salespunch360.mobile.ui.AppFeedback.showSuccess(successText)
    onResult(true)
   } catch (e: Exception) {
    val err = error(e)
    _state.value = _state.value.copy(saving = false, message = err, isError = true)
    com.salespunch360.mobile.ui.AppFeedback.showError(err)
    onResult(false)
   }
  }

 private fun error(e: Exception): String {
  if (e is ApiException && e.code == "OFFICE_LOCATION_REQUIRED") {
   return "Capture and save the office location first before enabling office geofence."
  }
  return apiMessage(e, "Settings could not be saved. Please try again.")
 }
}
