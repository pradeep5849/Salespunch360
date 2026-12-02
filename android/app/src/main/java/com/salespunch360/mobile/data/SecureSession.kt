package com.salespunch360.mobile.data
import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow

internal fun shouldInvalidateRejectedToken(currentToken:String?,rejectedToken:String?)=rejectedToken!=null&&currentToken==rejectedToken

class SecureSession(context:Context){
 private val appContext=context.applicationContext
 private val prefs=EncryptedSharedPreferences.create(context,"mobile_session",MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM)
 fun token()=synchronized(sessionLock){memoryToken?:prefs.getString("token",null)}
 fun userId()=synchronized(sessionLock){memoryUserId?:prefs.getString("user_id",null)}
 fun save(token:String,userId:String,rememberMe:Boolean=true)=synchronized(sessionLock){
  consentJob?.cancel()
  BillingAnalytics.clear(appContext)
  memoryToken=if(rememberMe)null else token;memoryUserId=if(rememberMe)null else userId
  if(rememberMe)prefs.edit().putString("token",token).putString("user_id",userId).apply() else prefs.edit().remove("token").remove("user_id").apply()
  consentJob=consentScope.launch {
   val result=try{ApiClient(this@SecureSession,token).readAnalyticsConsent()["consent"] as? JsonObject}catch(e:CancellationException){throw e}catch(e:Exception){null}
   synchronized(sessionLock){
    if(this@SecureSession.token()==token&&this@SecureSession.userId()==userId&&result!=null){
     val analytics=result["analytics"]?.jsonPrimitive?.booleanOrNull
     val ads=result["advertising"]?.jsonPrimitive?.booleanOrNull
     if(analytics!=null&&ads!=null)BillingAnalytics.choose(appContext,analytics,ads)
    }
   }
  }
  Unit
 }
 fun clear()=synchronized(sessionLock){consentJob?.cancel();memoryToken=null;memoryUserId=null;prefs.edit().clear().apply();BillingAnalytics.clear(appContext)}
 fun invalidate(){val owner=userId();clear();invalidationEvents.tryEmit(owner)}
 fun invalidateIfCurrent(rejectedToken:String?)=synchronized(sessionLock){if(!shouldInvalidateRejectedToken(token(),rejectedToken))return@synchronized;val owner=userId();clear();invalidationEvents.tryEmit(owner)}
 fun authorizationChanged(){authorizationChangeEvents.tryEmit(Unit)}
 companion object{
  private val sessionLock=Any()
  private val consentScope=CoroutineScope(SupervisorJob()+Dispatchers.IO)
  private var consentJob:Job?=null
  private var memoryToken:String?=null
  private var memoryUserId:String?=null
  private val invalidationEvents=MutableSharedFlow<String?>(extraBufferCapacity=1)
  private val authorizationChangeEvents=MutableSharedFlow<Unit>(extraBufferCapacity=1)
  val invalidations=invalidationEvents.asSharedFlow()
  val authorizationChanges=authorizationChangeEvents.asSharedFlow()
 }
}
