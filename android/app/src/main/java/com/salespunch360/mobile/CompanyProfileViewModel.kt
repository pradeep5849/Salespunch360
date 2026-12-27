package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.ApiException
import com.salespunch360.mobile.data.CompanyProfile
import com.salespunch360.mobile.data.CompanyProfileClient
import com.salespunch360.mobile.data.CompanyProfileUpdate
import com.salespunch360.mobile.data.SecureSession
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class CompanyProfileState(
    val loading: Boolean = true,
    val saving: Boolean = false,
    val uploadingLogo: Boolean = false,
    val profile: CompanyProfile? = null,
    val message: String? = null,
    val error: String? = null,
)

private data class LogoUpload(val bytes: ByteArray, val mimeType: String)

class CompanyProfileViewModel(app: Application) : AndroidViewModel(app) {
    private val client = CompanyProfileClient(SecureSession(app))
    private val _state = MutableStateFlow(CompanyProfileState())
    val state: StateFlow<CompanyProfileState> = _state;init{mirrorActionFeedback(_state,message={it.message},error={it.error})}

    init { load() }

    fun load() = viewModelScope.launch {
        _state.value = _state.value.copy(loading = true, message = null, error = null)
        _state.value = try {
            CompanyProfileState(loading = false, profile = client.load())
        } catch (e: Exception) {
            CompanyProfileState(loading = false, profile = _state.value.profile, error = message(e))
        }
    }

    fun save(update: CompanyProfileUpdate, onSaved: (CompanyProfile) -> Unit = {}) {
        if (_state.value.saving || _state.value.uploadingLogo) return
        viewModelScope.launch {
            _state.value = _state.value.copy(saving = true, message = null, error = null)
            try {
                val saved = client.save(update)
                _state.value = CompanyProfileState(
                    loading = false,
                    profile = saved,
                    message = if (saved.profileComplete) {
                        "Company details saved. Employee creation is now available."
                    } else {
                        "Company details saved. Complete the remaining required fields."
                    },
                )
                onSaved(saved)
            } catch (e: Exception) {
                _state.value = _state.value.copy(saving = false, error = message(e))
            }
        }
    }

    fun uploadLogo(uri: Uri) {
        if (_state.value.saving || _state.value.uploadingLogo) return
        viewModelScope.launch {
            _state.value = _state.value.copy(uploadingLogo = true, message = null, error = null)
            try {
                val upload = withContext(Dispatchers.IO) { readLogo(uri) }
                val uploaded = client.uploadLogo(upload.bytes, upload.mimeType)
                _state.value = CompanyProfileState(
                    loading = false,
                    profile = uploaded,
                    message = "Company logo uploaded successfully.",
                )
            } catch (e: Exception) {
                _state.value = _state.value.copy(uploadingLogo = false, error = message(e))
            }
        }
    }

    fun changePrimaryMobile(
        phone: String,
        idToken: String,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        viewModelScope.launch {
            try {
                val updatedPhone = client.changePrimaryMobile(phone, idToken)
                val refreshed = runCatching { client.load() }.getOrNull()
                    ?: _state.value.profile?.copy(primaryPhone = updatedPhone, primaryPhoneVerified = true)
                _state.value = _state.value.copy(
                    loading = false,
                    profile = refreshed,
                    message = "Primary mobile number updated and verified ($updatedPhone).",
                    error = null,
                )
                onSuccess(updatedPhone)
            } catch (e: Exception) {
                onError(changeMobileMessage(e))
            }
        }
    }

    fun requestPrimaryEmailChange(
        email: String,
        onSent: () -> Unit,
        onError: (String) -> Unit,
    ) {
        viewModelScope.launch {
            try {
                client.requestPrimaryEmailChange(email)
                onSent()
            } catch (e: Exception) {
                onError(changeEmailMessage(e))
            }
        }
    }

    fun confirmPrimaryEmailChange(
        email: String,
        code: String,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        viewModelScope.launch {
            try {
                val updatedEmail = client.confirmPrimaryEmailChange(email, code)
                val refreshed = runCatching { client.load() }.getOrNull()
                    ?: _state.value.profile?.copy(contactEmail = updatedEmail, contactEmailVerified = true)
                _state.value = _state.value.copy(
                    loading = false,
                    profile = refreshed,
                    message = "Email address updated and verified ($updatedEmail).",
                    error = null,
                )
                onSuccess(updatedEmail)
            } catch (e: Exception) {
                onError(changeEmailMessage(e))
            }
        }
    }

    private fun readLogo(uri: Uri): LogoUpload {
        val resolver = getApplication<Application>().contentResolver
        val rawType = resolver.getType(uri)?.lowercase()
        val mimeType = when (rawType) {
            "image/jpg", "image/jpeg" -> "image/jpeg"
            "image/png" -> "image/png"
            "image/webp" -> "image/webp"
            else -> throw IllegalArgumentException("LOGO_INVALID")
        }
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        resolver.openInputStream(uri)?.use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                total += read
                if (total > CompanyProfileClient.MAX_LOGO_BYTES) throw IllegalArgumentException("LOGO_INVALID")
                output.write(buffer, 0, read)
            }
        } ?: throw IllegalArgumentException("LOGO_INVALID")
        if (total == 0) throw IllegalArgumentException("LOGO_INVALID")
        return LogoUpload(output.toByteArray(), mimeType)
    }

    private fun changeMobileMessage(e: Exception) = when {
        (e as? ApiException)?.code == "PHONE_IN_USE" -> "This mobile number is already registered with another account."
        (e as? ApiException)?.code == "SAME_PHONE_NUMBER" -> "Enter a different mobile number from your current number."
        (e as? ApiException)?.code == "EMAIL_VERIFICATION_REQUIRED" -> "Verify your email address before changing your mobile number."
        (e as? ApiException)?.code == "INVALID_PHONE_NUMBER" -> "Enter a valid mobile number with country code."
        (e as? ApiException)?.code in setOf("INVALID_PHONE_PROOF", "PHONE_PROOF_REPLAYED") -> "OTP verification expired or invalid. Please request a new OTP."
        (e as? ApiException)?.code in setOf("FORBIDDEN", "UNAUTHORIZED") -> "You are not authorized to change this mobile number."
        e is IOException -> "You're offline. Reconnect and try again."
        else -> "Unable to update mobile number right now. Please try again."
    }

    private fun changeEmailMessage(e: Exception) = when {
        (e as? ApiException)?.code == "EMAIL_IN_USE" -> "This email address is already registered with another account."
        (e as? ApiException)?.code == "SAME_EMAIL" -> "Enter a different email address from your current email."
        (e as? ApiException)?.code == "INVALID_EMAIL" -> "Enter a valid email address."
        (e as? ApiException)?.code == "INVALID_OR_EXPIRED_CODE" -> "Verification code is invalid or expired. Please check or request a new code."
        (e as? ApiException)?.code == "EMAIL_VERIFICATION_REQUIRED" -> "Verify your current email address before changing your email."
        (e as? ApiException)?.code == "RATE_LIMITED" -> "Too many attempts. Wait a few minutes and try again."
        (e as? ApiException)?.code == "EMAIL_DELIVERY_UNAVAILABLE" -> "Unable to send verification email right now. Please try again."
        (e as? ApiException)?.code in setOf("FORBIDDEN", "UNAUTHORIZED") -> "You are not authorized to change this email address."
        e is IOException -> "You're offline. Reconnect and try again."
        else -> "Unable to update email address right now. Please try again."
    }

    private fun message(e: Exception) = when {
        (e as? ApiException)?.code == "PRIMARY_PHONE_LOCKED" -> "Primary mobile number is verified and locked. Use Change Mobile Number to update it."
        (e as? ApiException)?.code == "PRIMARY_EMAIL_LOCKED" -> "Email address is verified and locked. Use Change Email Address to update it."
        (e as? ApiException)?.code == "TEAM_STRUCTURE_CONFLICT" -> "Remove active Managers and resolve paid or pending Manager capacity before switching to Sales only. Your entered company details have been kept."
        (e as? ApiException)?.code == "INVALID_INPUT" -> "Check the required company details and try again."
        (e as? ApiException)?.code == "LOGO_INVALID" || e is IllegalArgumentException -> "Choose a JPG, PNG or WebP company logo up to 5 MB."
        (e as? ApiException)?.code == "FORBIDDEN" -> "Only an authorized Company Admin can update company details."
        e is IOException -> "You're offline. Reconnect and try again."
        else -> "Company details couldn't be updated."
    }
}
