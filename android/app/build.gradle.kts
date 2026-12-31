plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose"); id("org.jetbrains.kotlin.plugin.serialization"); id("com.google.devtools.ksp") }
if (file("google-services.json").exists()) apply(plugin="com.google.gms.google-services")
android { namespace="com.salespunch360.mobile"; compileSdk=36
 defaultConfig { applicationId="com.salespunch360.mobile"; minSdk=26; targetSdk=36; versionCode=13; versionName="0.9.63"; testInstrumentationRunner="androidx.test.runner.AndroidJUnitRunner"; buildConfigField("String","API_BASE_URL","\"https://www.salespunch360.com/\""); manifestPlaceholders["cleartextTraffic"]="false" }
 defaultConfig { buildConfigField("boolean","PLAY_DISTRIBUTION",providers.gradleProperty("playDistribution").orElse("false").get()) }
 buildFeatures { compose=true; buildConfig=true }
 val releaseStore=System.getenv("ANDROID_KEYSTORE_PATH");val releaseAlias=System.getenv("ANDROID_KEY_ALIAS");val releaseStorePassword=System.getenv("ANDROID_KEYSTORE_PASSWORD");val releaseKeyPassword=System.getenv("ANDROID_KEY_PASSWORD")
 if(listOf(releaseStore,releaseAlias,releaseStorePassword,releaseKeyPassword).all{!it.isNullOrBlank()})signingConfigs.create("production"){storeFile=file(releaseStore!!);keyAlias=releaseAlias;storePassword=releaseStorePassword;keyPassword=releaseKeyPassword}
 buildTypes { debug { buildConfigField("String","API_BASE_URL","\"http://10.0.2.2:3000/\""); manifestPlaceholders["cleartextTraffic"]="true" }; release { isMinifyEnabled=true; signingConfig=signingConfigs.findByName("production"); proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"),"proguard-rules.pro"); ndk { debugSymbolLevel = "FULL" } } }
 compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }; kotlinOptions { jvmTarget="17" }
}
dependencies {
 implementation("androidx.camera:camera-camera2:1.4.1"); implementation("androidx.camera:camera-lifecycle:1.4.1"); implementation("androidx.camera:camera-view:1.4.1"); implementation("com.google.zxing:core:3.5.3")
 implementation("androidx.browser:browser:1.8.0")
 implementation(platform("com.google.firebase:firebase-bom:33.9.0")); implementation("com.google.firebase:firebase-messaging"); implementation("com.google.firebase:firebase-analytics"); implementation("com.google.firebase:firebase-auth")
 implementation(platform("androidx.compose:compose-bom:2025.01.00")); implementation("androidx.activity:activity-compose:1.10.0"); implementation("androidx.fragment:fragment-ktx:1.8.5"); implementation("androidx.compose.material3:material3"); implementation("androidx.compose.material:material-icons-extended"); implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7"); implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
 implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1"); implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.0"); implementation("com.squareup.okhttp3:okhttp:4.12.0"); implementation("io.coil-kt.coil3:coil-compose:3.1.0"); implementation("io.coil-kt.coil3:coil-network-okhttp:3.1.0"); implementation("com.google.android.gms:play-services-location:21.3.0"); implementation("androidx.work:work-runtime-ktx:2.10.0"); implementation("androidx.security:security-crypto:1.1.0-alpha06")
 implementation("org.osmdroid:osmdroid-android:6.1.20")
 implementation("androidx.room:room-runtime:2.6.1"); implementation("androidx.room:room-ktx:2.6.1"); ksp("androidx.room:room-compiler:2.6.1")
 androidTestImplementation(platform("androidx.compose:compose-bom:2025.01.00")); androidTestImplementation("androidx.compose.ui:ui-test-junit4"); debugImplementation("androidx.compose.ui:ui-test-manifest")
 androidTestImplementation("androidx.test:runner:1.6.2"); androidTestImplementation("androidx.test.ext:junit:1.2.1"); androidTestImplementation("androidx.test:core:1.6.1")
 testImplementation("junit:junit:4.13.2"); testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.1"); testImplementation("org.mockito:mockito-core:5.15.2")
}

ksp { arg("room.schemaLocation", "$projectDir/schemas") }
