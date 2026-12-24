package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.OnboardingStatus
import com.salespunch360.mobile.data.SecureSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

/**
 * Strict sequential company onboarding (PL-022) for all three editions:
 * - Step 2 (!emailVerified): Email Verification ONLY. Company setup and all
 *   business operations remain hidden and blocked until email is verified.
 * - Step 3 (emailVerified && !companySetupComplete): Company Setup screen ONLY.
 *   Reuses native CompanyProfileScreen and calls [onRefresh] once saved.
 * - Step 4 (both complete): Caller automatically transitions to normal dashboard.
 */
@Composable
internal fun OnboardingRequiredScreen(
    companyName: String,
    onboarding: OnboardingStatus,
    onRefresh: () -> Unit,
    onLogout: () -> Unit,
) {
    if (!onboarding.emailVerified) {
        EmailVerificationStep(
            companyName = companyName,
            onCheckStatus = onRefresh,
            onLogout = onLogout,
        )
    } else {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "Complete Company Setup",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "Email verified. Save required company details to unlock $companyName.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                TextButton(onClick = onLogout) { Text("Sign out") }
            }
            HorizontalDivider()
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                CompanyProfileScreen(onComplete = onRefresh)
            }
        }
    }
}

@Composable
private fun EmailVerificationStep(
    companyName: String,
    onCheckStatus: () -> Unit,
    onLogout: () -> Unit,
) {
    val context = LocalContext.current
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
            "Verify your email address",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )
        Text(
            "Before setting up $companyName or accessing any business operations, please verify your administrator email address.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        OutlinedCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "Click the verification link sent to your registered email address. Once verified, tap Check Verification Status to continue to company setup.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Button(
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !sending,
                    onClick = {
                        sending = true; feedback = null; error = null
                        scope.launch {
                            try {
                                val session = SecureSession(context.applicationContext)
                                ApiClient(session, session.token()).resendOnboardingEmail()
                                feedback = "Verification email sent. Check your inbox and tap Check Verification Status."
                            } catch (e: CancellationException) {
                                throw e
                            } catch (_: Exception) {
                                error = "Could not resend verification email. Please try again later."
                            } finally {
                                sending = false
                            }
                        }
                    },
                ) { Text(if (sending) "Sending…" else "Resend Verification Email") }
                OutlinedButton(
                    modifier = Modifier.fillMaxWidth(),
                    onClick = onCheckStatus,
                ) { Text("Check Verification Status") }
            }
        }

        feedback?.let { Text(it, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall) }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }

        TextButton(
            onClick = onLogout,
            modifier = Modifier.align(Alignment.CenterHorizontally),
        ) { Text("Sign out") }
    }
}
