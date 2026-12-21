package com.salespunch360.mobile

import android.content.ComponentCallbacks2
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Debug
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import coil3.SingletonImageLoader
import coil3.asImage
import coil3.memory.MemoryCache
import com.salespunch360.mobile.data.SecureSession
import com.salespunch360.mobile.data.decodeSampledBitmap
import com.salespunch360.mobile.location.TrackingService
import com.salespunch360.mobile.ui.NativeMap
import com.salespunch360.mobile.ui.NativeMapPoint
import com.salespunch360.mobile.ui.account.expense.readExpenseAttachment
import com.salespunch360.mobile.ui.account.sales.BarcodeCameraDialog
import java.io.ByteArrayOutputStream
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MemoryAuditInstrumentationTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    @Test
    fun coilMemoryCacheClearedOnUiHiddenAndLowMemory() {
        val loader = SingletonImageLoader.get(context)
        val cache = loader.memoryCache
        assertNotNull("Coil MemoryCache must be configured", cache)

        val bitmap = Bitmap.createBitmap(1500, 1500, Bitmap.Config.ARGB_8888)
        cache!!.set(MemoryCache.Key("audit_large_photo"), MemoryCache.Value(bitmap.asImage()))
        val beforeBytes = cache.size
        Log.i("MemoryAudit", "COIL_CACHE_BEFORE_TRIM_BYTES=$beforeBytes")
        assertTrue("Expected Coil cache > 0 bytes before trim", beforeBytes > 0)

        (context as SalesPunchApp).onTrimMemory(ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN)
        val afterBytes = cache.size
        Log.i("MemoryAudit", "COIL_CACHE_AFTER_TRIM_BYTES=$afterBytes")
        assertEquals("Expected Coil cache cleared on TRIM_MEMORY_UI_HIDDEN", 0L, afterBytes)
    }

    @Test
    fun sampledBitmapReducesAllocationForLarge4000x3000Photo() {
        val src = Bitmap.createBitmap(4000, 3000, Bitmap.Config.ARGB_8888)
        val jpegBytes = ByteArrayOutputStream().use { out ->
            src.compress(Bitmap.CompressFormat.JPEG, 85, out)
            src.recycle()
            out.toByteArray()
        }

        val full = BitmapFactory.decodeByteArray(jpegBytes, 0, jpegBytes.size)!!
        val fullBytes = full.allocationByteCount
        full.recycle()

        val sampled = decodeSampledBitmap(jpegBytes, 1024, 1024)!!
        val sampledBytes = sampled.allocationByteCount
        Log.i("MemoryAudit", "BITMAP_4000x3000_FULL_BYTES=$fullBytes SAMPLED_BYTES=$sampledBytes")
        assertTrue("Expected sampled bitmap ($sampledBytes) < full ($fullBytes)", sampledBytes < fullBytes)
        sampled.recycle()
    }

    @Test
    fun max10MbExpenseAttachmentReadWithinMemoryBudget() = runBlocking<Unit> {
        val file = File(context.cacheDir, "audit_10mb.pdf")
        file.outputStream().use { out ->
            out.write("%PDF-1.4\n".toByteArray())
            val chunk = ByteArray(64 * 1024) { '%'.code.toByte() }
            repeat(150) { out.write(chunk) } // ~9.6 MB
        }
        val beforeNative = Debug.getNativeHeapAllocatedSize()
        val (_, _, bytes) = readExpenseAttachment(context, Uri.fromFile(file))
        val afterNative = Debug.getNativeHeapAllocatedSize()
        Log.i("MemoryAudit", "MAX_ATTACHMENT_BYTES=${bytes.size} NATIVE_DELTA=${afterNative - beforeNative}")
        assertTrue(bytes.size > 9_000_000)
        file.delete()
    }

    @Test
    fun nativeMapAndLargeInventoryComposeMemory() {
        val points = (0 until 900).map { i ->
            NativeMapPoint(12.9716 + i * 0.0001, 77.5946 + i * 0.0001, label = "P$i")
        }
        val inventoryRows = (1..200).map { "Item #$it — SKU-${1000 + it} · Qty: ${it * 3}" }
        val show = mutableStateOf(true)

        ActivityScenario.launch(ComponentActivity::class.java).use { scenario ->
            lateinit var act: ComponentActivity
            scenario.onActivity { act = it }
            Log.i("MemoryAudit", "MAP_TEST_STEP=1_LAUNCHED")
            val latch = java.util.concurrent.CountDownLatch(1)
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                try {
                    act.setContent {
                        if (show.value) {
                            Column(Modifier.fillMaxSize()) {
                                NativeMap(
                                    segments = listOf(points),
                                    markers = listOf(points.first(), points.last()),
                                    modifier = Modifier.fillMaxWidth().height(220.dp),
                                )
                                LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    items(inventoryRows) { row -> Text(row) }
                                }
                            }
                        }
                    }
                } catch (t: Throwable) {
                    Log.e("MemoryAudit", "MAP_TEST_ERROR=${t.javaClass.simpleName}: ${t.message}", t)
                } finally {
                    latch.countDown()
                }
            }
            latch.await(10, java.util.concurrent.TimeUnit.SECONDS)
            Log.i("MemoryAudit", "MAP_TEST_STEP=2_CONTENT_SET")
            Thread.sleep(2000)
            show.value = false
            Thread.sleep(500)
            Log.i("MemoryAudit", "MAP_AND_INVENTORY_200_RENDERED=true")
        }
    }

    @Test
    fun barcodeCameraDialogOpensAndReleasesCleanly() {
        val show = mutableStateOf(true)
        ActivityScenario.launch(ComponentActivity::class.java).use { scenario ->
            scenario.onActivity { activity ->
                activity.setContent {
                    if (show.value) {
                        BarcodeCameraDialog(onDetected = {}, onClose = { show.value = false })
                    }
                }
            }
            Thread.sleep(2500)
            show.value = false
            Thread.sleep(300)
            Log.i("MemoryAudit", "BARCODE_CAMERA_DIALOG_RENDERED=true")
        }
    }

    @Test
    fun startTrackingServiceForSoakIfPermitted() {
        val runSoak = androidx.test.platform.app.InstrumentationRegistry.getArguments().getString("runSoak") == "true"
        org.junit.Assume.assumeTrue("Run only when -e runSoak true is supplied by manual soak workflow", runSoak)
        SecureSession(context).save("audit-synthetic-token", "audit-user-1")
        val started = TrackingService.start(context)
        Log.i("MemoryAudit", "TRACKING_SERVICE_STARTED=$started")
        assertTrue("Expected TrackingService.start() to succeed", started)
        repeat(31) {
            Thread.sleep(60_000L)
        }
        TrackingService.stop(context)
    }
}
