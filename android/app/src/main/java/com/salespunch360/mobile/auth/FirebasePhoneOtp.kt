package com.salespunch360.mobile.auth

import android.app.Activity
import com.google.firebase.FirebaseException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.PhoneAuthCredential
import com.google.firebase.auth.PhoneAuthOptions
import com.google.firebase.auth.PhoneAuthProvider
import java.util.concurrent.TimeUnit

/** Produces phone ownership proof; does not establish a SalesPunch session. */
internal class FirebasePhoneOtp(private val auth: FirebaseAuth = FirebaseAuth.getInstance()) {
    fun send(
        activity: Activity,
        phone: String,
        resendToken: PhoneAuthProvider.ForceResendingToken?,
        onSent: (String, PhoneAuthProvider.ForceResendingToken) -> Unit,
        onAutomatic: (PhoneAuthCredential) -> Unit,
        onFailure: (Exception) -> Unit
    ) {
        if (!Regex("^\\+[1-9]\\d{1,14}$").matches(phone)) {
            onFailure(IllegalArgumentException("Invalid phone number"))
            return
        }
        val options = PhoneAuthOptions.newBuilder(auth)
            .setActivity(activity)
            .setPhoneNumber(phone)
            .setTimeout(60L, TimeUnit.SECONDS)
            .setCallbacks(object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
                override fun onVerificationCompleted(credential: PhoneAuthCredential) = onAutomatic(credential)
                override fun onVerificationFailed(error: FirebaseException) = onFailure(error)
                override fun onCodeSent(id: String, token: PhoneAuthProvider.ForceResendingToken) = onSent(id, token)
            })
        if (resendToken != null) options.setForceResendingToken(resendToken)
        PhoneAuthProvider.verifyPhoneNumber(options.build())
    }

    fun confirm(
        credential: PhoneAuthCredential,
        onProof: (String) -> Unit,
        onFailure: (Exception) -> Unit
    ) {
        auth.signInWithCredential(credential).addOnCompleteListener { signIn ->
            val user = if (signIn.isSuccessful) signIn.result?.user else null
            if (user == null) {
                auth.signOut()
                onFailure(signIn.exception ?: IllegalStateException("Verification failed"))
                return@addOnCompleteListener
            }
            user.getIdToken(true).addOnCompleteListener { result ->
                val token = if (result.isSuccessful) result.result?.token else null
                auth.signOut()
                if (token.isNullOrBlank()) onFailure(result.exception ?: IllegalStateException("Proof unavailable"))
                else onProof(token)
            }
        }
    }
}
