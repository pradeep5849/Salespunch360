package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.data.RegistrationClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun FirstUsePhoneDialog(
    status: RegistrationClient.FirstUsePhoneStatus,
    client: RegistrationClient,
    onVerified: () -> Unit,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var proof by remember(status.phone) { mutableStateOf<String?>(null) }
    var confirming by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val phone = status.phone.orEmpty()
    AlertDialog(
        onDismissRequest = {},
        title = { Text("Verify your mobile number") },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth().verticalScroll(androidx.compose.foundation.rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (!status.enabled) Text("Mobile verification is temporarily unavailable. Verify on the website or contact your administrator.")
                else if (!Regex("^\\+[1-9]\\d{1,14}$").matches(phone)) Text("Contact your administrator to assign a valid mobile number.")
                else {
                    RegistrationPhoneOtp(phone, {}, { proof = it }, !confirming, editablePhone = false) { number, allowed, failed ->
                        scope.launch {
                            try { client.reserveFirstUsePhone(number); allowed() }
                            catch (e: CancellationException) { throw e }
                            catch (_: Exception) { failed("OTP unavailable or limit reached. Please try again later.") }
                        }
                    }
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            TextButton(enabled = proof != null && !confirming, onClick = {
                val token = proof ?: return@TextButton
                scope.launch {
                    confirming = true; error = null
                    try { client.confirmFirstUsePhone(phone, token); onVerified() }
                    catch (e: CancellationException) { throw e }
                    catch (_: Exception) { error = "Unable to confirm verification. Please try again." }
                    finally { confirming = false }
                }
            }) { Text(if (confirming) "Confirming…" else "Continue") }
        },
        dismissButton = { TextButton(onClick = onLogout, enabled = !confirming) { Text("Sign out") } }
    )
}
