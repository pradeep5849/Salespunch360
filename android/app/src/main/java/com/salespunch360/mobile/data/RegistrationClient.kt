package com.salespunch360.mobile.data

import com.salespunch360.mobile.BuildConfig
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

data class RegistrationLogo(val bytes:ByteArray,val mimeType:String)

class RegistrationClient(private val session: SecureSession) {
    private val json = Json { ignoreUnknownKeys = true }
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()
    private val media = "application/json".toMediaType()

    data class FirstUsePhoneStatus(val required: Boolean, val enabled: Boolean, val phone: String?)

    private suspend fun phoneRequest(path: String, payload: String? = null): kotlinx.serialization.json.JsonObject = withContext(Dispatchers.IO) {
        val token = session.token() ?: throw ApiException(401, "UNAUTHORIZED")
        val builder = Request.Builder().url(BuildConfig.API_BASE_URL + path)
            .header("Authorization", "Bearer " + token)
        if (payload == null) builder.get() else builder.post(payload.toRequestBody(media))
        http.newCall(builder.build()).execute().use { response ->
            val root = json.parseToJsonElement(response.body?.string() ?: "{}").jsonObject
            if (!response.isSuccessful) throw ApiException(response.code, root["error"]?.jsonPrimitive?.content)
            root
        }
    }

    suspend fun firstUsePhoneStatus(): FirstUsePhoneStatus {
        val root = phoneRequest("api/v1/mobile/auth/verify-phone")
        return FirstUsePhoneStatus(root.getValue("required").jsonPrimitive.content.toBooleanStrict(),
            root.getValue("enabled").jsonPrimitive.content.toBooleanStrict(),
            root["phone"]?.jsonPrimitive?.content?.takeUnless { it == "null" })
    }

    suspend fun reserveFirstUsePhone(phone: String) {
        val payload = buildJsonObject { put("phone", phone) }
        val root = phoneRequest("api/v1/mobile/auth/verify-phone/reserve", payload.toString())
        if (root["allowed"]?.jsonPrimitive?.content != "true") throw ApiException(503, "OTP_UNAVAILABLE")
    }

    suspend fun confirmFirstUsePhone(phone: String, proof: String) {
        val payload = buildJsonObject { put("phone", phone); put("idToken", proof) }
        val root = phoneRequest("api/v1/mobile/phone-otp/confirm", payload.toString())
        if (root["verified"]?.jsonPrimitive?.content != "true") throw ApiException(503, "OTP_UNAVAILABLE")
    }

    suspend fun phoneConfig(): Pair<Boolean, Boolean> = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(BuildConfig.API_BASE_URL + "api/v1/mobile/auth/phone-config").get().build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw ApiException(response.code, "OTP_UNAVAILABLE")
            val root = json.parseToJsonElement(response.body?.string() ?: "{}").jsonObject
            Pair(root.getValue("registrationRequired").jsonPrimitive.content.toBooleanStrict(),
                root.getValue("nativeOtpEnabled").jsonPrimitive.content.toBooleanStrict())
        }
    }

    suspend fun reservePhoneOtp(phone: String) = withContext(Dispatchers.IO) {
        val payload = buildJsonObject { put("phone", phone) }
        val request = Request.Builder().url(BuildConfig.API_BASE_URL + "api/v1/mobile/auth/phone-otp/reserve")
            .post(payload.toString().toRequestBody(media)).build()
        http.newCall(request).execute().use { response ->
            val root = json.parseToJsonElement(response.body?.string() ?: "{}").jsonObject
            if (!response.isSuccessful || root["allowed"]?.jsonPrimitive?.content != "true")
                throw ApiException(response.code, root["error"]?.jsonPrimitive?.content)
        }
    }

    suspend fun register(
        productEdition: String,
        companyName: String,
        adminName: String,
        adminEmail: String,
        adminPassword: String,
        confirmPassword: String,
        logo:RegistrationLogo?=null,
        adminPhone: String? = null,
        firebasePhoneToken: String? = null,
        analyticsConsent: Boolean = false,
    ): Bootstrap = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("productEdition", productEdition)
            put("companyName", companyName.trim())
            put("adminName", adminName.trim())
            put("adminEmail", adminEmail.trim())
            put("adminPassword", adminPassword)
            put("confirmPassword", confirmPassword)
            put("legalConsent", true)
            if (analyticsConsent) put("analyticsConsent", true)
            adminPhone?.let { put("adminPhone", it) }
            firebasePhoneToken?.let { put("firebasePhoneToken", it) }
        }
        val request = Request.Builder()
            .url(BuildConfig.API_BASE_URL + "api/v1/mobile/auth/register")
            .header("Accept", "application/json")
            .post(if(logo==null)payload.toString().toRequestBody(media)else MultipartBody.Builder().setType(MultipartBody.FORM).apply{payload.forEach{(key,value)->addFormDataPart(key,value.jsonPrimitive.content)};addFormDataPart("companyLogo","company-logo",logo.bytes.toRequestBody(logo.mimeType.toMediaType()))}.build())
            .build()

        http.newCall(request).execute().use { response ->
            val raw = response.body?.string() ?: "{}"
            val parsedRoot = runCatching { json.parseToJsonElement(raw).jsonObject }.getOrNull()
            if (!response.isSuccessful) {
                val code = parsedRoot?.get("error")?.jsonPrimitive?.content
                throw ApiException(response.code, code)
            }
            val root = parsedRoot ?: throw ApiException(500, "INVALID_RESPONSE")
            val bootstrap = root["bootstrap"] ?: throw ApiException(500, "INVALID_RESPONSE")
            val accessToken = root["accessToken"]?.jsonPrimitive?.content
                ?: throw ApiException(500, "INVALID_RESPONSE")
            val decoded = json.decodeFromJsonElement(Bootstrap.serializer(), bootstrap)
            session.save(accessToken, decoded.user.id)
            decoded
        }
    }
}
