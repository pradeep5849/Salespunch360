package com.salespunch360.mobile

import android.app.ActivityManager
import android.app.Application
import android.content.ComponentCallbacks2
import android.content.Context
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.memory.MemoryCache
import com.salespunch360.mobile.data.AppDatabase
import com.salespunch360.mobile.data.BillingAnalytics
import com.salespunch360.mobile.push.PushNotifications

internal fun coilMemoryCachePercent(isLowRamDevice: Boolean, totalMemBytes: Long): Double =
    if (isLowRamDevice || totalMemBytes <= 4_800L * 1024L * 1024L) 0.10 else 0.15

@Suppress("DEPRECATION")
internal fun shouldClearMemoryCacheOnTrim(level: Int): Boolean =
    level >= ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN ||
        level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW ||
        level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL

class SalesPunchApp : Application(), SingletonImageLoader.Factory {
    val database by lazy { AppDatabase.create(this) }

    override fun onCreate() {
        super.onCreate()
        BillingAnalytics.restore(this)
        PushNotifications.ensureChannel(this)
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val info = ActivityManager.MemoryInfo()
        val totalMem = if (am != null) {
            am.getMemoryInfo(info)
            info.totalMem
        } else {
            0L
        }
        val percent = coilMemoryCachePercent(am?.isLowRamDevice == true, totalMem)
        return ImageLoader.Builder(context)
            .memoryCache {
                MemoryCache.Builder()
                    .maxSizePercent(context, percent)
                    .build()
            }
            .build()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (shouldClearMemoryCacheOnTrim(level)) {
            SingletonImageLoader.get(this).memoryCache?.clear()
        }
    }
}
