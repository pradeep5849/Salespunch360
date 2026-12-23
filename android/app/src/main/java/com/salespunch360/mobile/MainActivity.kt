package com.salespunch360.mobile

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.data.MobileRole
import com.salespunch360.mobile.data.Workspace
import com.salespunch360.mobile.data.validatedWorkspaces
import com.salespunch360.mobile.location.TrackingService
import com.salespunch360.mobile.ui.*
import com.salespunch360.mobile.ui.account.NativeAccountAuthenticatedApp

class MainActivity : ComponentActivity() {
    private val notifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {}
    private var deepLink by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        deepLink = intent?.dataString
        if (Build.VERSION.SDK_INT >= 33) notifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        setContent { AppTheme { SalesPunchAppRoot(deepLink = deepLink) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        deepLink = intent.dataString
    }
}

@Composable
fun SalesPunchAppRoot(vm: MainViewModel = viewModel(), deepLink: String? = null) {
    var authPage by rememberSaveable { mutableStateOf("welcome") }
    val state = vm.state.collectAsStateWithLifecycle().value
    val context = LocalContext.current
    val bootstrap = state.bootstrap
    val shouldTrack = bootstrap?.let {
        state.status == AppStatus.AUTHENTICATED &&
            it.attendance != null &&
            it.features.gpsTrackingEnabled &&
            Workspace.SALES in validatedWorkspaces(it)
    } == true

    LaunchedEffect(state.status) {
        if (state.status == AppStatus.AUTHENTICATED) authPage = "welcome"
    }
    LaunchedEffect(deepLink) {
        if (deepLink != null) vm.handleDeepLink(deepLink)
    }
    LaunchedEffect(state.status, shouldTrack, bootstrap?.user?.id) {
        when {
            shouldTrack -> TrackingService.start(context)
            state.status == AppStatus.AUTHENTICATED || state.status == AppStatus.SIGNED_OUT -> TrackingService.stop(context)
        }
    }

    CompanyBranchPresentationProvider(bootstrap?.company?.branchUiEnabled?:true,bootstrap?.user?.salesRole==MobileRole.PRIMARY_ADMIN){
    when (state.status) {
        AppStatus.PHONE_VERIFICATION -> {
            val phoneStatus = state.phoneStatus
            if (phoneStatus != null) {
                LoadingScreen("Mobile verification required")
                FirstUsePhoneDialog(phoneStatus, vm.phoneClient, { vm.validateSession() }, { vm.logout() })
            } else {
                RetryScreen("Unable to check mobile verification.", vm::validateSession, vm::logout)
            }
        }
        AppStatus.STARTING -> LoadingScreen("Securing your session…")
        AppStatus.SIGNED_OUT -> if (authPage == "register") {
            NativeRegistrationScreen(
                onBack = { authPage = "welcome" },
                onRegistered = { authPage = "welcome"; vm.validateSession() },
            )
        } else if (authPage == "login") {
            androidx.activity.compose.BackHandler(enabled = !state.submitting) { authPage = "welcome" }
            LoginScreen(state.message, state.submitting, vm::clearMessage, vm::login) { authPage = "register" }
        } else {
            PublicWelcomeScreen({ authPage = "login" }, { authPage = "register" })
        }
        AppStatus.RECOVERABLE_ERROR -> RetryScreen(
            state.message ?: "Unable to connect",
            vm::validateSession,
            vm::logout,
        )
        AppStatus.AUTHENTICATED -> {
            val data = state.bootstrap
            val canSwitch = data?.let { it.canSwitchWorkspace && validatedWorkspaces(it).size == 2 } == true
            if (data == null || state.workspace == null) {
                LoadingScreen()
            } else if (data.onboarding?.unlocked == false) {
                OnboardingRequiredScreen(
                    companyName = data.company.name,
                    onboarding = data.onboarding,
                    onRefresh = vm::validateSession,
                    onLogout = vm::logout,
                )
            } else when (state.workspace) {
                Workspace.SALES -> {
                    if (data.user.salesRole == null) {
                        RetryScreen("Sales access changed. Refresh your session.", vm::validateSession, vm::logout)
                    } else {
                        val switch = if (canSwitch) ({ vm.switchToAccount() }) else null
                        when (data.user.salesRole) {
                            MobileRole.SALES -> SalesDrawerAuthenticatedApp(
                                data,
                                state.message,
                                vm::clearMessage,
                                { start, location, branchId, done -> vm.attendance(start, location, branchId, done) },
                                vm::logout,
                                switch,
                            )
                            MobileRole.PRIMARY_ADMIN -> PrimaryAdminAuthenticatedApp(
                                data,
                                state.message,
                                vm::clearMessage,
                                vm::logout,
                                switch,
                            )
                            MobileRole.ADMIN, MobileRole.MANAGER -> AdminManagerAuthenticatedApp(
                                data,
                                state.message,
                                vm::clearMessage,
                                { start, location, branchId, done -> vm.attendance(start, location, branchId, done) },
                                vm::logout,
                                switch,
                            )
                        }
                        TrackingSetupPrompt(enabled=data.features.gpsTrackingEnabled&&data.features.fieldWorkEnabled)
                    }
                }
                Workspace.ACCOUNT -> NativeAccountAuthenticatedApp(
                    data,
                    if (canSwitch) vm::switchToSales else null,
                    vm::logout,
                )
            }
        }
    }
    }
}
