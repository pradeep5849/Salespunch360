package com.salespunch360.mobile

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.RegistrationClient
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import com.salespunch360.mobile.data.Bootstrap
import com.salespunch360.mobile.data.ForbiddenMobileRoleException
import com.salespunch360.mobile.data.LocationPayload
import com.salespunch360.mobile.data.MobileAuthClient
import com.salespunch360.mobile.data.MobileLoginFailure
import com.salespunch360.mobile.data.SecureSession
import com.salespunch360.mobile.data.Workspace
import com.salespunch360.mobile.data.WorkspacePreferenceStore
import com.salespunch360.mobile.data.resolveWorkspace
import com.salespunch360.mobile.data.validatedWorkspaces
import com.salespunch360.mobile.location.TrackingService
import com.salespunch360.mobile.location.LocationSyncWorker
import com.salespunch360.mobile.push.PushNotifications
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

enum class AppStatus { STARTING, SIGNED_OUT, AUTHENTICATED, PHONE_VERIFICATION, RECOVERABLE_ERROR }

data class AppState(
    val status: AppStatus = AppStatus.STARTING,
    val bootstrap: Bootstrap? = null,
    val workspace: Workspace? = null,
    val accountPath: String = "/workspace/account",
    val accountSessionEpoch: Int = 0,
    val message: String? = null,
    val submitting: Boolean = false,
    val phoneStatus: RegistrationClient.FirstUsePhoneStatus? = null,
)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val session = SecureSession(app)
    private val api = ApiClient(session)
    val phoneClient = RegistrationClient(session)
    private val auth = MobileAuthClient(app, session)
    private val workspacePreference = WorkspacePreferenceStore(app)
    private val _state = MutableStateFlow(AppState())
    val state: StateFlow<AppState> = _state
    private var pendingAccountPath: String? = null

    init {
        viewModelScope.launch {
            SecureSession.invalidations.collect { owner ->
                secureSignOut("Your session expired. Please sign in again.", owner)
            }
        }
        viewModelScope.launch {
            SecureSession.authorizationChanges.collect { refreshAuthorization() }
        }
        if (session.token() == null) _state.value = AppState(AppStatus.SIGNED_OUT) else validateSession()
    }

    fun login(email: String, password: String, rememberMe: Boolean) {
        if (_state.value.submitting) return
        viewModelScope.launch {
            _state.value = AppState(AppStatus.SIGNED_OUT, submitting = true)
            try {
                val bootstrap = auth.login(email.trim(), password, rememberMe)
                if (bootstrap == null) { validateSession() } else if (applyBootstrap(bootstrap)) PushNotifications.register(getApplication())
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                if (error is ForbiddenMobileRoleException) session.clear()
                _state.value = AppState(AppStatus.SIGNED_OUT, message = loginMessage(error))
            }
        }
    }

    fun validateSession() = viewModelScope.launch {
        _state.value = _state.value.copy(status = AppStatus.STARTING, message = null)
        try {
            val phoneStatus = phoneClient.firstUsePhoneStatus()
            if (phoneStatus.required) {
                TrackingService.stop(getApplication())
                pauseSalesLocal(session.userId())
                _state.value = AppState(status = AppStatus.PHONE_VERIFICATION, phoneStatus = phoneStatus)
                return@launch
            }
            val bootstrap = api.bootstrap()
            if (applyBootstrap(bootstrap)) PushNotifications.register(getApplication())
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            when (error) {
                is IOException -> _state.value = _state.value.copy(status = AppStatus.RECOVERABLE_ERROR, message = "You're offline. Reconnect and try again.")
                is ForbiddenMobileRoleException -> secureSignOut("This account cannot sign in to the mobile app.")
                is ApiException -> if (error.status == 401) secureSignOut("Your session expired. Please sign in again.") else _state.value = _state.value.copy(status = AppStatus.RECOVERABLE_ERROR, message = "We couldn't validate your session. Please try again.")
                else -> _state.value = _state.value.copy(status = AppStatus.RECOVERABLE_ERROR, message = "We couldn't validate your session. Please try again.")
            }
        }
    }

    fun attendance(start: Boolean, location: LocationPayload?, branchId:String?, onSuccess: () -> Unit) {
        if (_state.value.submitting) return
        _state.value = _state.value.copy(submitting = true, message = null)
        val previousAttendanceId=_state.value.bootstrap?.attendance?.id
        viewModelScope.launch {
            var confirmation = ""
            try {
                val saved = api.attendance(if (start) "START" else "END", location,branchId).attendance
                val confirmedAt = if(start) saved.startedAt else saved.endedAt
                confirmation = confirmedAt?.let { value ->
                    val time = runCatching { java.time.OffsetDateTime.parse(value).atZoneSameInstant(java.time.ZoneId.of("Asia/Kolkata")).format(java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy, h:mm a")) + " IST" }.getOrDefault(value)
                    "Attendance ${if(start) "started" else "stopped"} successfully at $time."
                } ?: "Attendance saved. Refresh to verify its confirmed time."
                val bootstrap = _state.value.bootstrap
                if (bootstrap != null) _state.value = _state.value.copy(bootstrap = bootstrap.copy(attendance = if (start) saved else null))
                val warning=attendanceDeviceRecovery(
                    { if (start && bootstrap?.features?.gpsTrackingEnabled == true) TrackingService.start(getApplication()) else TrackingService.stop(getApplication()) },
                    { session.userId()?.let { LocationSyncWorker.schedule(getApplication(), it) } }
                )
                if(warning!=null)confirmation += " $warning"
                onSuccess()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (attendanceResponseMayBeLost(e)) {
                    try {
                        val refreshed=api.bootstrap()
                        if(!applyBootstrap(refreshed, forcedWorkspace = Workspace.SALES)||Workspace.SALES !in validatedWorkspaces(refreshed))return@launch
                        if(!refreshed.features.attendanceEnabled){_state.value=_state.value.copy(message="Attendance is no longer available. Review updated company settings and access.");return@launch}
                        val recovered=attendanceTransportRecovery(start,previousAttendanceId,refreshed.attendance)
                        _state.value=_state.value.copy(message=listOfNotNull(recovered,_state.value.message).distinct().joinToString(" "))
                    } catch (cancel: CancellationException) { throw cancel }
                    catch (_: Exception) { _state.value = _state.value.copy(status = AppStatus.RECOVERABLE_ERROR,message="Attendance could not be confirmed while disconnected. Reconnect and refresh before retrying.") }
                    return@launch
                }
                _state.value = _state.value.copy(message = apiMessage(e, "Could not confirm attendance. Refresh before trying again."), submitting = false)
                return@launch
            } finally {
                _state.value = _state.value.copy(submitting = false)
            }
            _state.value = _state.value.copy(message=confirmation)
            try { applyBootstrap(api.bootstrap(), forcedWorkspace = Workspace.SALES) }
            catch (e: CancellationException) { throw e }
            catch (_: Exception) { _state.value = _state.value.copy(message = "$confirmation Refresh pending; refresh when connected.") }
        }
    }

    fun switchToAccount(path: String = "/workspace/account") {
        val current = _state.value
        val bootstrap = current.bootstrap ?: return
        val authorized = validatedWorkspaces(bootstrap)
        if (Workspace.ACCOUNT !in authorized) return
        val safe = nativeAccountPathOrNull(path) ?: "/workspace/account"
        workspacePreference.save(Workspace.ACCOUNT)
        _state.value = current.copy(workspace = Workspace.ACCOUNT, accountPath = safe, message = null)
    }

    fun switchToSales() {
        viewModelScope.launch {
            try { applyBootstrap(api.bootstrap(), forcedWorkspace = Workspace.SALES) }
            catch (error: CancellationException) { throw error }
            catch (error: Exception) {
                if (error is ApiException && error.status == 401) secureSignOut("Your session expired. Please sign in again.")
                else _state.value = _state.value.copy(message = "Sales access could not be refreshed.")
            }
        }
    }

    fun handleDeepLink(raw: String?) {
        val safe = raw?.let(::nativeAccountPathOrNull) ?: return
        pendingAccountPath = safe
        val bootstrap = _state.value.bootstrap
        if (bootstrap != null && Workspace.ACCOUNT in validatedWorkspaces(bootstrap)) switchToAccount(safe)
    }

    fun clearMessage() { _state.value = _state.value.copy(message = null) }

    fun logout() = viewModelScope.launch {
        val owner = session.userId()
        TrackingService.stop(getApplication())
        try { api.logout() }
        catch (error: CancellationException) { throw error }
        catch (_: IOException) { }
        catch (_: ApiException) { }
        finally {
            withContext(NonCancellable) {
                pauseSalesLocal(owner)
                session.clear()
                workspacePreference.clear()
                pendingAccountPath = null
                _state.value = AppState(AppStatus.SIGNED_OUT)
            }
        }
    }

    private fun refreshAuthorization() = viewModelScope.launch {
        try { applyBootstrap(api.bootstrap()) }
        catch (error: CancellationException) { throw error }
        catch (error: Exception) { if (error is ApiException && error.status == 401) secureSignOut("Your session expired. Please sign in again.") }
    }

    private suspend fun applyBootstrap(bootstrap: Bootstrap, forcedWorkspace: Workspace? = null): Boolean {
        val phoneStatus = phoneClient.firstUsePhoneStatus()
        if (phoneStatus.required) {
            TrackingService.stop(getApplication())
            pauseSalesLocal(session.userId())
            _state.value = AppState(status = AppStatus.PHONE_VERIFICATION, phoneStatus = phoneStatus)
            return false
        }
        val authorized = validatedWorkspaces(bootstrap)
        if (authorized.isEmpty()) {
            secureSignOut("This account no longer has an authorized mobile workspace.")
            return false
        }

        var deviceWarning:String?=null
        if (Workspace.SALES !in authorized) {
            TrackingService.stop(getApplication())
            purgeSalesLocal(session.userId())
        } else {
            deviceWarning=attendanceDeviceRecovery(
                { if (bootstrap.features.gpsTrackingEnabled && bootstrap.attendance != null) TrackingService.start(getApplication()) else TrackingService.stop(getApplication()) },
                { session.userId()?.let { if (bootstrap.features.gpsTrackingEnabled) LocationSyncWorker.schedule(getApplication(), it) } }
            )
        }

        val deepPath = pendingAccountPath
        val desired = when {
            deepPath != null && Workspace.ACCOUNT in authorized -> Workspace.ACCOUNT
            forcedWorkspace != null && forcedWorkspace in authorized -> forcedWorkspace
            else -> resolveWorkspace(authorized, workspacePreference.get())
        }
        if (desired == null) {
            secureSignOut("This account no longer has an authorized mobile workspace.")
            return false
        }

        val accountPath = deepPath ?: _state.value.accountPath
        if (deepPath != null && desired == Workspace.ACCOUNT) pendingAccountPath = null
        workspacePreference.save(desired)
        _state.value = AppState(
            status = AppStatus.AUTHENTICATED,
            bootstrap = bootstrap,
            workspace = desired,
            accountPath = accountPath,
            accountSessionEpoch = _state.value.accountSessionEpoch,
            message = listOfNotNull(_state.value.message,deviceWarning).distinct().joinToString(" ").ifBlank{null},
        )
        return true
    }

    private suspend fun secureSignOut(message: String, invalidatedOwner: String? = session.userId()) {
        TrackingService.stop(getApplication())
        pauseSalesLocal(invalidatedOwner)
        session.clear()
        workspacePreference.clear()
        pendingAccountPath = null
        _state.value = AppState(AppStatus.SIGNED_OUT, message = message)
    }

    /** Stop retry work but preserve owner-isolated unsent GPS so the same user can recover it after sign-in. */
    private fun pauseSalesLocal(owner: String?) {
        owner?.let { LocationSyncWorker.cancel(getApplication(), it) }
    }

    /** Purge location state only when Sales authorization itself has been removed. */
    private suspend fun purgeSalesLocal(owner: String?) {
        owner?.let {
            getApplication<SalesPunchApp>().database.locations().clearOwner(it)
            getApplication<SalesPunchApp>().database.locations().clearStatus(it)
            LocationSyncWorker.cancel(getApplication(), it)
        }
    }

    private fun loginMessage(error: Exception) = when {
        error is ForbiddenMobileRoleException -> "This account cannot sign in to the mobile app."
        error is IOException -> "You're offline. Check your connection and try again."
        error is MobileLoginFailure && error.code == "DEVICE_MISMATCH" -> "This account is registered to another device. Please contact your administrator to reset the registered device."
        error is MobileLoginFailure && error.status == 429 -> "Too many sign-in attempts. Please wait and try again."
        error is MobileLoginFailure && error.status in listOf(400, 401, 403) -> "Email or password is incorrect."
        error is ApiException && error.status == 429 -> "Too many sign-in attempts. Please wait and try again."
        error is ApiException && error.status in listOf(400, 401, 403) -> "Email or password is incorrect."
        else -> "Unable to sign in right now. Please try again."
    }
}
