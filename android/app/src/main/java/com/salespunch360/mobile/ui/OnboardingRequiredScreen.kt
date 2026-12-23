package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.OnboardingStatus
import com.salespunch360.mobile.data.SecureSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun OnboardingRequiredScreen(
    companyName: String,
    onboarding: OnboardingStatus,
    onRefresh: () -> Unit,
    onLogout: () -> Unit,
) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    var sending by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            "Complete setup to unlock $companyName",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            "Leads, employees, sales, purchases, expenses, inventory, parties, cash, bank, and accounting remain locked until BOTH requirements below are completed.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        OutlinedCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "1. Verify email address",
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        if (onboarding.emailVerified) "Done" else "Pending",
                        maxLines = 1,
                        softWrap = false,
                        color = if (onboarding.emailVerified) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Text(
                    if (onboarding.emailVerified) "Administrator email is verified."
                    else "Click the verification link sent to your registered email address.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (!onboarding.emailVerified) {
                    Button(
                        enabled = !sending,
                        onClick = {
                            sending = true; feedback = null; error = null
                            scope.launch {
                                try {
                                    val session = SecureSession(context.applicationContext)
                                    ApiClient(session, session.token()).resendOnboardingEmail()
                                    feedback = "Verification email sent. Check your inbox and tap Refresh status."
                                } catch (e: CancellationException) {
                                    throw e
                                } catch (_: Exception) {
                                    error = "Could not resend verification email. Please try again later."
                                } finally {
                                    sending = false
                                }
                            }
                        },
                    ) { Text(if (sending) "Sending…" else "Resend verification email") }
                }
            }
        }

        OutlinedCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "2. Complete company details",
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        if (onboarding.companySetupComplete) "Done" else "Pending",
                        maxLines = 1,
                        softWrap = false,
                        color = if (onboarding.companySetupComplete) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Text(
                    if (onboarding.companySetupComplete) "Required company address and contact details are saved."
                    else "Add your business address, city, state, postal code, country, contact name, phone, and email.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                OutlinedButton(
                    onClick = {
                        runCatching { uriHandler.openUri("https://www.salespunch360.com/workspace/company-profile") }
                    },
                ) {
                    Text(if (onboarding.companySetupComplete) "Review company details" else "Complete company details")
                }
            }
        }

        feedback?.let { Text(it, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall) }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }

        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Button(onClick = onRefresh, modifier = Modifier.weight(1f)) { Text("Refresh status") }
            OutlinedButton(onClick = onLogout, modifier = Modifier.weight(1f)) { Text("Sign out") }
        }
    }
}
