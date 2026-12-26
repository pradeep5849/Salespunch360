package com.salespunch360.mobile.ui

import android.util.Patterns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import com.salespunch360.mobile.data.RegistrationLogo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import coil3.compose.AsyncImage
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.clickable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.R
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import com.salespunch360.mobile.data.BillingAnalytics
import com.salespunch360.mobile.data.RegistrationClient
import com.salespunch360.mobile.data.SecureSession
import java.io.IOException
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable fun LoginScreen(message:String?,submitting:Boolean,onEdit:()->Unit,onLogin:(String,String,Boolean)->Unit,onSignUp:()->Unit){
 var email by remember{mutableStateOf("")};var password by remember{mutableStateOf("")};var rememberMe by remember{mutableStateOf(false)};var visible by remember{mutableStateOf(false)};var attempted by remember{mutableStateOf(false)};val context=LocalContext.current;val passwordFocus=remember{FocusRequester()};val focus=LocalFocusManager.current;val keyboard=LocalSoftwareKeyboardController.current;val validEmail=Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches()
 Column(Modifier.fillMaxSize().background(SalesPale).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal=16.dp,vertical=24.dp),horizontalAlignment=Alignment.CenterHorizontally){
 Surface(shape=RoundedCornerShape(18.dp),border=BorderStroke(1.dp,SalesLine),color=Color.White,modifier=Modifier.fillMaxWidth()){Column(Modifier.fillMaxWidth().padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){
  Image(painter=painterResource(R.drawable.salespunch360_logo),contentDescription="SalesPunch360 — Track. Punch. Perform.",modifier=Modifier.fillMaxWidth().heightIn(max=150.dp),contentScale=ContentScale.Fit);Spacer(Modifier.height(12.dp));Text("Field force management, simplified",textAlign=TextAlign.Center,color=SalesMuted,fontWeight=FontWeight.SemiBold);Spacer(Modifier.height(28.dp));Text("Welcome Back!",style=MaterialTheme.typography.headlineLarge,fontWeight=FontWeight.Bold,color=SalesNavy,textAlign=TextAlign.Center);Text("Sign in to continue",color=SalesMuted);Spacer(Modifier.height(24.dp))
  OutlinedTextField(email,{email=it;onEdit()},Modifier.fillMaxWidth(),label={Text("Email")},placeholder={Text("Email")},singleLine=true,isError=attempted&&!validEmail,supportingText={if(attempted&&!validEmail)Text("Enter a valid email address")},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Email,imeAction=ImeAction.Next),keyboardActions=KeyboardActions(onNext={passwordFocus.requestFocus()}),enabled=!submitting)
  Spacer(Modifier.height(8.dp));OutlinedTextField(password,{password=it;onEdit()},Modifier.fillMaxWidth().focusRequester(passwordFocus),label={Text("Password")},placeholder={Text("Password")},singleLine=true,visualTransformation=if(visible)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={IconButton({visible=!visible}){Icon(if(visible)Icons.Default.VisibilityOff else Icons.Default.Visibility,if(visible)"Hide password" else "Show password")}},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Password,imeAction=ImeAction.Done),keyboardActions=KeyboardActions(onDone={focus.clearFocus();attempted=true;if(validEmail&&password.isNotBlank()&&!submitting)onLogin(email,password,rememberMe)}),enabled=!submitting)
  Row(Modifier.fillMaxWidth().padding(top=10.dp).toggleable(value=rememberMe,enabled=!submitting,role=Role.Checkbox,onValueChange={rememberMe=it;onEdit()}),verticalAlignment=Alignment.CenterVertically){Checkbox(rememberMe,onCheckedChange=null,enabled=!submitting);Text("Remember me")}
  message?.let { Spacer(Modifier.height(12.dp)); MessageBanner(it, onEdit) }
  Spacer(Modifier.height(20.dp))
  Button(
      onClick = {
          attempted = true
          if (validEmail && password.isNotBlank()) {
              focus.clearFocus()
              keyboard?.hide()
              onLogin(email, password, rememberMe)
          }
      },
      modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
      enabled = !submitting && password.isNotBlank(),
  ) {
      if (submitting) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp)
      else Text("Sign In")
  }
  Spacer(Modifier.height(18.dp))
  FlowRow(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.Center,
      verticalArrangement = Arrangement.Center,
  ) {
      Text("Don’t have an account?", Modifier.align(Alignment.CenterVertically))
      TextButton(onClick = onSignUp) { Text("Register Now") }
  }
 }}
 Text("© ${java.time.Year.now().value} SalesPunch360. All rights reserved.",modifier=Modifier.padding(top=20.dp),textAlign=TextAlign.Center,color=SalesMuted);TextButton({openPublicPage(context)}){Text("Explore SalesPunch360 & support")}
 }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable fun NativeRegistrationScreen(onBack:()->Unit,onRegistered:()->Unit){
 var logo by remember{mutableStateOf<RegistrationLogo?>(null)};var logoUri by remember{mutableStateOf<android.net.Uri?>(null)};var passwordVisible by remember{mutableStateOf(false)};var confirmationVisible by remember{mutableStateOf(false)}
 var product by remember{mutableStateOf("SALESPUNCH360")};var company by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var email by remember{mutableStateOf("")};var password by remember{mutableStateOf("")};var confirm by remember{mutableStateOf("")};var accepted by remember{mutableStateOf(false)};var attempted by remember{mutableStateOf(false)};var submitting by remember{mutableStateOf(false)};var message by remember{mutableStateOf<String?>(null)}
 val context=LocalContext.current;val uriHandler=LocalUriHandler.current;val scope=rememberCoroutineScope();val client=remember(context){RegistrationClient(SecureSession(context.applicationContext))}
 var attributionConsent by remember { mutableStateOf(BillingAnalytics.preAuthDecision(context)?.let { it.first && it.second } ?: false) }
 var phone by remember { mutableStateOf("") }
 var phoneProof by remember { mutableStateOf<String?>(null) }
 var phoneConfig by remember { mutableStateOf<Pair<Boolean, Boolean>?>(null) }
 var configError by remember { mutableStateOf(false) }
 var configAttempt by remember { mutableStateOf(0) }
 LaunchedEffect(configAttempt) {
    configError = false
    try { phoneConfig = client.phoneConfig() }
    catch (e: kotlinx.coroutines.CancellationException) { throw e }
    catch (_: Exception) { configError = true }
 }
 val otpReady = phoneConfig?.let { (required, enabled) -> !required || (enabled && phoneProof != null) } == true
 val logoPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->if(uri!=null)scope.launch{try{val selected=withContext(Dispatchers.IO){val mime=context.contentResolver.getType(uri).orEmpty();require(mime in listOf("image/jpeg","image/png","image/webp"));val bytes=context.contentResolver.openInputStream(uri)?.use{input->val output=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);var count:Int;while(input.read(buffer).also{count=it}!=-1){require(output.size()+count<=5*1024*1024);output.write(buffer,0,count)};output.toByteArray()}?:throw java.io.IOException("Image unavailable");require(bytes.isNotEmpty());RegistrationLogo(bytes,mime)};logo=selected;logoUri=uri;message=null}catch(_:Exception){message="Choose a JPEG, PNG or WebP image up to 5 MB."}}}
 val validCompany=company.trim().length>=2;val validName=name.trim().length>=2;val validEmail=Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches();val strongPassword=password.length>=12&&password.any(Char::isLowerCase)&&password.any(Char::isUpperCase)&&password.any(Char::isDigit);val passwordsMatch=password==confirm&&confirm.isNotEmpty();val fieldsEntered=company.isNotBlank()&&name.isNotBlank()&&email.isNotBlank()&&password.isNotBlank()&&confirm.isNotBlank()
 fun edit(){message=null}
 Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal=24.dp,vertical=16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  TextButton(onClick={if(!submitting)onBack()},contentPadding=PaddingValues(0.dp),enabled=!submitting){Text("← Back")}
  Text("Create your workspace",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold);Text("Start your SalesPunch360 free trial.")
  Text("Choose product",style=MaterialTheme.typography.titleMedium)
  FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
   listOf(
    "SALESPUNCH360" to "Sales Tracking",
    "SALESPUNCH360_ACCOUNT" to "Account",
    "SALESPUNCH360_PLUS" to "Plus",
   ).forEach{(value,label)->FilterChip(selected=product==value,onClick={product=value;edit()},label={Text(label)},enabled=!submitting)}
  }
  val (editionTitle, editionBadge, editionFeatures) = when (product) {
   "SALESPUNCH360_ACCOUNT" -> Triple(
    "SalesPunch360 Account — Fixed yearly package",
    "Account & Business Management",
    listOf("1 Account Admin, 1 Accountant, 1 Project Manager & 1 Data Entry", "Sales, purchases, GST, inventory, expenses & cash/bank", "Add another complete package anytime as you grow", "Free trial — no credit card required"),
   )
   "SALESPUNCH360_PLUS" -> Triple(
    "SalesPunch360 Plus — No separate surcharge",
    "Field Sales + Account Management",
    listOf("Combines Sales seats with complete Account package capacity", "Single unified workspace & subscription", "Switch smoothly between Sales and Account modules", "Free trial — no credit card required"),
   )
   else -> Triple(
    "SalesPunch360 — Role-based seats",
    "Field Sales & CRM",
    listOf("Primary Admin included", "Additional Admin, Manager & Sales seats", "Leads, follow-ups, visits & team attendance", "Free trial — no credit card required"),
   )
  }
  OutlinedCard(Modifier.fillMaxWidth()) {
   Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
    Text(editionTitle, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
    Text(editionBadge, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
    editionFeatures.forEach { feature ->
     Text("• $feature", style = MaterialTheme.typography.bodySmall)
    }
   }
  }
  OutlinedTextField(company,{company=it;edit()},Modifier.fillMaxWidth(),label={Text("Company name")},singleLine=true,enabled=!submitting,isError=attempted&&!validCompany,supportingText={if(attempted&&!validCompany)Text("Enter at least 2 characters")})
  Text("Company logo (optional)");logoUri?.let{AsyncImage(model=it,contentDescription="Company logo preview",modifier=Modifier.size(96.dp))};Row{TextButton({logoPicker.launch("image/*")},enabled=!submitting){Text("Choose logo")};if(logo!=null)TextButton({logo=null;logoUri=null},enabled=!submitting){Text("Remove logo")}};Text("JPEG, PNG or WebP · maximum 5 MB",style=MaterialTheme.typography.bodySmall)
  OutlinedTextField(name,{name=it;edit()},Modifier.fillMaxWidth(),label={Text("Full name")},singleLine=true,enabled=!submitting,isError=attempted&&!validName,supportingText={if(attempted&&!validName)Text("Enter at least 2 characters")})
  OutlinedTextField(email,{email=it;edit()},Modifier.fillMaxWidth(),label={Text("Email address")},singleLine=true,enabled=!submitting,isError=attempted&&!validEmail,supportingText={if(attempted&&!validEmail)Text("Enter a valid email address")},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Email))
  if (phoneConfig?.first == true && phoneConfig?.second == true) {
    RegistrationPhoneOtp(phone, { phone = it; phoneProof = null }, { phoneProof = it }, !submitting) { number, allowed, failed ->
        scope.launch {
            try { client.reservePhoneOtp(number); allowed() }
            catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (e: ApiException) { failed(if (e.code == "SMS_LIMIT_REACHED" || e.code == "RATE_LIMITED") "OTP limit reached. Please try again later." else "OTP unavailable. Please try again.") }
            catch (_: Exception) { failed("Unable to connect. Please try again.") }
        }
    }
  } else if (phoneConfig?.first == true) {
    Text("Mobile verification is temporarily unavailable in the app. Please register on the website.")
    TextButton({ uriHandler.openUri("https://www.salespunch360.com/register") }) { Text("Register on website") }
    TextButton({ configAttempt++ }) { Text("Retry mobile verification") }
  } else if (configError) {
    Text("Unable to load registration settings.")
    TextButton({ configAttempt++ }) { Text("Retry") }
  } else if (phoneConfig == null) {
    Text("Checking registration settings…")
  }
  OutlinedTextField(password,{password=it;edit()},Modifier.fillMaxWidth(),label={Text("Password")},singleLine=true,enabled=!submitting,visualTransformation=if(passwordVisible)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={IconButton(onClick={passwordVisible=!passwordVisible},enabled=!submitting){Icon(if(passwordVisible)Icons.Default.VisibilityOff else Icons.Default.Visibility,if(passwordVisible)"Hide password" else "Show password")}},isError=attempted&&!strongPassword,supportingText={Text(if(attempted&&!strongPassword)"Use at least 12 characters with uppercase, lowercase and a number" else "At least 12 characters, with uppercase, lowercase and a number")})
  OutlinedTextField(confirm,{confirm=it;edit()},Modifier.fillMaxWidth(),label={Text("Confirm password")},singleLine=true,enabled=!submitting,visualTransformation=if(confirmationVisible)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={IconButton(onClick={confirmationVisible=!confirmationVisible},enabled=!submitting){Icon(if(confirmationVisible)Icons.Default.VisibilityOff else Icons.Default.Visibility,if(confirmationVisible)"Hide confirmed password" else "Show confirmed password")}},isError=(confirm.isNotEmpty()&&password!=confirm)||(attempted&&!passwordsMatch),supportingText={if((confirm.isNotEmpty()&&password!=confirm)||(attempted&&!passwordsMatch))Text("Passwords do not match")})
  Row(verticalAlignment=Alignment.Top){
   Checkbox(accepted,{accepted=it;edit()},enabled=!submitting)
   Column(Modifier.padding(top=8.dp)){
    Text("I agree to the")
    Text("Terms of Service",color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.SemiBold,modifier=Modifier.clickable{runCatching{uriHandler.openUri("https://www.salespunch360.com/terms")}})
    Text("and acknowledge the")
    Text("Privacy Policy.",color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.SemiBold,modifier=Modifier.clickable{runCatching{uriHandler.openUri("https://www.salespunch360.com/privacy")}})
   }
  }
  Row(verticalAlignment=Alignment.Top){
   Checkbox(attributionConsent,{attributionConsent=it;edit()},enabled=!submitting)
   Text("Optional: Allow analytics & Google Ads attribution measurement (installs, sign-ups, trials). No customer data or in-app ads.",style=MaterialTheme.typography.bodySmall,modifier=Modifier.padding(top=8.dp))
  }
  message?.let{MessageBanner(it){message=null}}
  Button(onClick={
   attempted=true
   if(!validCompany||!validName||!validEmail||!strongPassword||!passwordsMatch||!accepted||!otpReady)return@Button
   scope.launch{
    submitting=true;message=null
    try{
     val appCtx=context.applicationContext
     val preAuth=BillingAnalytics.preAuthDecision(appCtx)
     val analytics=attributionConsent
     val ads=attributionConsent&&(preAuth?.second!=false)
     client.register(product,company,name,email,password,confirm,logo,phone.takeIf { phoneConfig?.first == true },phoneProof,analyticsConsent=analytics)
     val session=SecureSession(appCtx)
     if(analytics){
      BillingAnalytics.choose(appCtx,true,ads)
      val api=ApiClient(session,session.token())
      kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob()+Dispatchers.IO).launch{
       runCatching{api.saveAnalyticsConsent(true,ads)}
       BillingAnalytics.logRegistrationAndTrial(appCtx,api)
      }
     }else if(preAuth!=null){
      BillingAnalytics.choose(appCtx,false,false)
      val api=ApiClient(session,session.token())
      kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob()+Dispatchers.IO).launch{
       runCatching{api.saveAnalyticsConsent(false,false)}
      }
     }
     onRegistered()
    }
    catch(error:Exception){message=registrationMessage(error)}
    finally{submitting=false}
   }
  },Modifier.fillMaxWidth().heightIn(min=48.dp),enabled=!submitting&&accepted&&fieldsEntered&&otpReady){if(submitting)CircularProgressIndicator(Modifier.size(22.dp),strokeWidth=2.dp)else Text("Start my free trial")}
 }
}

private fun registrationMessage(error:Exception)=when(error){
 is ApiException->when(error.code){
  "EMAIL_IN_USE"->"An account already exists with this email address."
  "LOGO_INVALID"->"Choose a valid JPEG, PNG or WebP image up to 5 MB."
  "INVALID_INPUT"->"Please review the registration details and try again."
  "LEGAL_CONSENT_REQUIRED"->"Agree to the Terms of Service and acknowledge the Privacy Policy to continue."
  "RATE_LIMITED"->"Too many registration attempts. Please wait and try again."
  else->"Unable to create your account. Please try again."
 }
 is IOException->"You're offline. Reconnect and try again."
 else->"Unable to create your account. Please try again."
}

@Composable
fun PublicWelcomeScreen(onSignIn: () -> Unit, onRegister: () -> Unit) {
    val uri = LocalUriHandler.current
    val context = LocalContext.current
    var showPrivacyChoices by remember { mutableStateOf(false) }
    var preAuth by remember { mutableStateOf(BillingAnalytics.preAuthDecision(context)) }
    Column(
        Modifier.fillMaxSize().background(SalesPale).verticalScroll(rememberScrollState())
            .navigationBarsPadding().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Image(painterResource(R.drawable.salespunch360_logo), "SalesPunch360",
            Modifier.fillMaxWidth().heightIn(max = 150.dp), contentScale = ContentScale.Fit)
        Text("Manage your field workforce smarter", style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold, color = SalesNavy, textAlign = TextAlign.Center)
        Text("Track. Punch. Perform.", color = SalesMuted, textAlign = TextAlign.Center)
        Surface(shape = RoundedCornerShape(18.dp), color = Color.White,
            border = BorderStroke(1.dp, SalesLine), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Field force tracking", fontWeight = FontWeight.Bold, color = SalesNavy)
                Text("Attendance and location tracking")
                Text("Customer visits and team activity")
                Text("Sales and workforce reports")
            }
        }
        Button(onRegister, Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text("Start My Free Trial") }
        OutlinedButton(onSignIn, Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text("Sign In") }
        TextButton({ uri.openUri("https://www.salespunch360.com/pricing") }) { Text("View Plans & Pricing") }
        TextButton({ showPrivacyChoices = true }) { Text("Privacy & Attribution Choices") }
        if (showPrivacyChoices) {
            AlertDialog(
                onDismissRequest = { showPrivacyChoices = false },
                title = { Text("Privacy & Attribution Choices", color = SalesNavy) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            "Optional analytics and Google Ads attribution measurement (installs, sign-ups, trials). No customer data is sent, ad personalization stays off, and no in-app ads are shown.",
                            style = MaterialTheme.typography.bodySmall,
                        )
                        preAuth?.let { (analytics, ads) ->
                            Text(
                                when {
                                    analytics && ads -> "Current choice: Analytics and advertising attribution"
                                    analytics -> "Current choice: Analytics only"
                                    else -> "Current choice: Optional tracking off"
                                },
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = SalesNavy,
                            )
                        }
                        TextButton({
                            BillingAnalytics.choosePreAuth(context.applicationContext, false, false)
                            preAuth = false to false
                            showPrivacyChoices = false
                        }, modifier = Modifier.fillMaxWidth()) { Text("Reject optional") }
                        TextButton({
                            BillingAnalytics.choosePreAuth(context.applicationContext, true, false)
                            preAuth = true to false
                            showPrivacyChoices = false
                        }, modifier = Modifier.fillMaxWidth()) { Text("Analytics only") }
                        TextButton({
                            BillingAnalytics.choosePreAuth(context.applicationContext, true, true)
                            preAuth = true to true
                            showPrivacyChoices = false
                        }, modifier = Modifier.fillMaxWidth()) { Text("Analytics and advertising attribution") }
                    }
                },
                confirmButton = {
                    TextButton({ showPrivacyChoices = false }) { Text("Close") }
                },
            )
        }
    }
}
