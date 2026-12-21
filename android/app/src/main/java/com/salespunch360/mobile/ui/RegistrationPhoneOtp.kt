package com.salespunch360.mobile.ui

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.PhoneAuthProvider
import com.salespunch360.mobile.auth.FirebasePhoneOtp

private fun Context.otpActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.otpActivity()
    else -> null
}

/** UI only; caller must authorize SMS sends before enabling this component. */
@Composable
internal fun RegistrationPhoneOtp(
    phone: String,
    onPhoneChange: (String) -> Unit,
    onProof: (String?) -> Unit,
    enabled: Boolean,
    editablePhone: Boolean = true,
    authorizeSend: (String, () -> Unit, (String) -> Unit) -> Unit
) {
    val activity = LocalContext.current.otpActivity()
    var verificationId by remember(phone) { mutableStateOf<String?>(null) }
    var resend by remember(phone) { mutableStateOf<PhoneAuthProvider.ForceResendingToken?>(null) }
    var code by remember(phone) { mutableStateOf("") }
    var busy by remember(phone) { mutableStateOf(false) }
    var verified by remember(phone) { mutableStateOf(false) }
    var message by remember(phone) { mutableStateOf<String?>(null) }
    val currentPhone by rememberUpdatedState(phone)
    val proofCallback by rememberUpdatedState(onProof)
    var active by remember { mutableStateOf(true) }
    DisposableEffect(Unit) { onDispose { active = false } }
    fun fail(error: Throwable? = null) {
        busy = false
        val code = (error as? com.google.firebase.auth.FirebaseAuthException)?.errorCode
            ?: error?.let { it::class.simpleName }
            ?: "UNKNOWN"
        android.util.Log.w("FirebasePhoneOtp", "OTP failed: code=$code")
        message = when (error) {
            is com.google.firebase.FirebaseNetworkException -> "Network error. Check your connection and try again."
            is com.google.firebase.FirebaseTooManyRequestsException -> "Too many SMS attempts. Wait a few minutes and try again."
            is com.google.firebase.auth.FirebaseAuthInvalidCredentialsException -> when (code) {
                "ERROR_INVALID_VERIFICATION_CODE" -> "Invalid OTP code. Please check and try again."
                "ERROR_INVALID_PHONE_NUMBER" -> "Enter a valid mobile number with country code."
                "ERROR_SESSION_EXPIRED" -> "OTP expired. Tap Resend OTP to request a new code."
                else -> "Verification failed ($code). Please try again."
            }
            is com.google.firebase.auth.FirebaseAuthException -> when (code) {
                "ERROR_APP_NOT_AUTHORIZED" -> "This app build is not authorized for Firebase Phone Auth ($code)."
                "ERROR_CAPTCHA_CHECK_FAILED", "ERROR_MISSING_CLIENT_IDENTIFIER" -> "App verification failed ($code). Please update Google Play services and retry."
                "ERROR_QUOTA_EXCEEDED" -> "SMS quota exceeded ($code). Try again later."
                "ERROR_OPERATION_NOT_ALLOWED" -> "Phone sign-in is disabled in Firebase ($code)."
                else -> "Verification failed ($code). Please try again."
            }
            else -> "Verification failed ($code). Please try again."
        }
    }
    fun confirm(credential: com.google.firebase.auth.PhoneAuthCredential) {
        val requested = phone
        busy = true
        runCatching {
            FirebasePhoneOtp().confirm(credential, { token ->
                if (active && currentPhone == requested) {
                    busy = false; verified = true; message = null; proofCallback(token)
                }
            }, { error -> if (active && currentPhone == requested) fail(error) })
        }.onFailure { error -> fail(error) }
    }
    OutlinedTextField(phone, { onProof(null); onPhoneChange(it) }, Modifier.fillMaxWidth(),
        label = { Text("Mobile number with country code") }, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), enabled = enabled && !busy && editablePhone)
    if (verified) Text("Mobile number verified", color = MaterialTheme.colorScheme.primary)
    else {
        Button(onClick = {
            val host = activity ?: return@Button
            val requested = phone
            busy = true; message = null
            authorizeSend(requested, {
                if (active && currentPhone == requested) {
                    runCatching {
                        FirebasePhoneOtp().send(host, requested, resend,
                            { id, token -> if (active && currentPhone == requested && !verified) {
                                verificationId = id; resend = token; busy = false
                            } },
                            { credential -> if (active && currentPhone == requested && !verified) confirm(credential) },
                            { error -> if (active && currentPhone == requested) fail(error) })
                    }.onFailure { error -> fail(error) }
                }
            }, { error -> if (active && currentPhone == requested) { busy = false; message = error } })
        }, enabled = enabled && !busy && activity != null && Regex("^\\+[1-9]\\d{1,14}$").matches(phone)) {
            Text(if (verificationId == null) "Send OTP" else "Resend OTP")
        }
        verificationId?.let { id ->
            OutlinedTextField(code, { code = it.filter(Char::isDigit).take(6) }, Modifier.fillMaxWidth(),
                label = { Text("OTP") }, singleLine = true, enabled = enabled && !busy,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
            Button(onClick = { confirm(PhoneAuthProvider.getCredential(id, code)) },
                enabled = enabled && !busy && code.length == 6) { Text("Verify OTP") }
        }
    }
    if (busy) CircularProgressIndicator(Modifier.size(22.dp))
    message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
}
