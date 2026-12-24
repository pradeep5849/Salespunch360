package com.salespunch360.mobile.ui

import android.content.Context
import android.view.View
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.salespunch360.mobile.BuildConfig
import java.io.File
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.BoundingBox
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.CustomZoomButtonsController
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polyline

data class NativeMapPoint(
    val latitude: Double,
    val longitude: Double,
    val label: String? = null,
    val snippet: String? = null,
    val showInfo: Boolean = false,
)

private const val MAX_RENDERED_ROUTE_POINTS = 900

@Volatile
private var osmInitialized = false

/**
 * Ensures OSMDroid has a valid cache directory and a compliant User-Agent before
 * creating any MapView. Without this, tile.openstreetmap.org can reject requests
 * (HTTP 403) and leave the map rendering as a blank light-blue tile grid.
 */
internal fun ensureOsmConfigured(context: Context) {
    val appContext = context.applicationContext
    val config = Configuration.getInstance()
    if (!osmInitialized) {
        val prefs = appContext.getSharedPreferences("osmdroid", Context.MODE_PRIVATE)
        config.load(appContext, prefs)
        val baseDir = File(appContext.cacheDir, "osmdroid").apply { mkdirs() }
        val tileDir = File(baseDir, "tiles").apply { mkdirs() }
        config.osmdroidBasePath = baseDir
        config.osmdroidTileCache = tileDir
        osmInitialized = true
    }
    config.userAgentValue = "SalesPunch360/${BuildConfig.VERSION_NAME} (https://www.salespunch360.com; ${appContext.packageName})"
}

internal fun sampleRouteSegments(segments: List<List<NativeMapPoint>>): List<List<NativeMapPoint>> {
    val nonEmpty = segments.filter { it.isNotEmpty() }
    val total = nonEmpty.sumOf { it.size }
    if (total <= MAX_RENDERED_ROUTE_POINTS) return nonEmpty

    val budgetPerSegment = (MAX_RENDERED_ROUTE_POINTS / nonEmpty.size).coerceAtLeast(2)
    return nonEmpty.map { segment ->
        if (segment.size <= budgetPerSegment) return@map segment
        if (budgetPerSegment == 2) return@map listOf(segment.first(), segment.last())

        val sampled = ArrayList<NativeMapPoint>(budgetPerSegment)
        sampled += segment.first()
        val interiorBudget = budgetPerSegment - 2
        val step = (segment.size - 2).toDouble() / interiorBudget
        repeat(interiorBudget) { index ->
            val sourceIndex = (1 + index * step).toInt().coerceIn(1, segment.lastIndex - 1)
            sampled += segment[sourceIndex]
        }
        sampled += segment.last()
        sampled
    }
}

private fun fitMapToPoints(view: MapView, points: List<NativeMapPoint>) {
    if (points.isEmpty()) return
    if (points.size == 1) {
        view.controller.setCenter(GeoPoint(points[0].latitude, points[0].longitude))
        view.controller.setZoom(17.0)
        view.invalidate()
        return
    }
    val north = points.maxOf { it.latitude }
    val south = points.minOf { it.latitude }
    val east = points.maxOf { it.longitude }
    val west = points.minOf { it.longitude }
    val box = BoundingBox(north, east, south, west)
    val applyFit = {
        if (view.width > 0 && view.height > 0 && view.isAttachedToWindow) {
            if (north == south && east == west) {
                view.controller.setCenter(GeoPoint(north, east))
                view.controller.setZoom(17.0)
            } else {
                view.zoomToBoundingBox(box, false, 64)
            }
            view.invalidate()
        }
    }
    if (view.width > 0 && view.height > 0) {
        view.post(applyFit)
    } else {
        val listener = object : View.OnLayoutChangeListener {
            override fun onLayoutChange(
                v: View,
                left: Int,
                top: Int,
                right: Int,
                bottom: Int,
                oldLeft: Int,
                oldTop: Int,
                oldRight: Int,
                oldBottom: Int,
            ) {
                if (right > left && bottom > top) {
                    v.removeOnLayoutChangeListener(this)
                    v.post(applyFit)
                }
            }
        }
        view.addOnLayoutChangeListener(listener)
    }
}

@Composable
fun NativeMap(
    segments: List<List<NativeMapPoint>>,
    markers: List<NativeMapPoint>,
    modifier: Modifier = Modifier.fillMaxWidth().height(260.dp),
) {
    val context = LocalContext.current
    ensureOsmConfigured(context)

    // Keep the full report data untouched, but bound the amount of geometry rendered by
    // OSMDroid. This prevents a dense day of GPS points from blocking the Compose UI thread.
    val renderedSegments = remember(segments) { sampleRouteSegments(segments) }
    val renderedMarkers = remember(markers) { markers.distinctBy { Triple(it.latitude, it.longitude, it.label) } }
    val allRenderedPoints = remember(renderedSegments, renderedMarkers) {
        buildList {
            renderedSegments.forEach { addAll(it) }
            addAll(renderedMarkers)
        }
    }
    var retryToken by remember { mutableIntStateOf(0) }
    val renderHash = remember(renderedSegments, renderedMarkers, retryToken) {
        31 * (31 * renderedSegments.hashCode() + renderedMarkers.hashCode()) + retryToken
    }

    val map = remember {
        ensureOsmConfigured(context)
        MapView(context).apply {
            setTileSource(TileSourceFactory.MAPNIK)
            setMultiTouchControls(true)
            setUseDataConnection(true)
            isTilesScaledToDpi = true
            zoomController.setVisibility(CustomZoomButtonsController.Visibility.SHOW_AND_FADEOUT)
            controller.setZoom(16.0)
        }
    }
    val lastRenderHash = remember(map) { intArrayOf(Int.MIN_VALUE) }

    DisposableEffect(map) {
        map.onResume()
        onDispose {
            map.onPause()
            map.onDetach()
        }
    }

    Box(modifier = modifier.clipToBounds()) {
        AndroidView(
            factory = { map },
            modifier = Modifier.fillMaxSize(),
            update = { view ->
                if (lastRenderHash[0] != renderHash) {
                    lastRenderHash[0] = renderHash
                    view.setTileSource(TileSourceFactory.MAPNIK)
                    view.overlays.clear()

                    renderedSegments.forEach { segment ->
                        view.overlays.add(
                            Polyline(view).apply {
                                setPoints(segment.map { GeoPoint(it.latitude, it.longitude) })
                                outlinePaint.color = android.graphics.Color.rgb(25, 96, 180)
                                outlinePaint.strokeWidth = 7f
                            },
                        )
                    }

                    renderedMarkers.forEachIndexed { index, point ->
                        val marker = Marker(view).apply {
                            position = GeoPoint(point.latitude, point.longitude)
                            title = point.label ?: "Location ${index + 1}"
                            snippet = point.snippet
                            setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
                        }
                        view.overlays.add(marker)
                        if (point.showInfo) marker.showInfoWindow()
                    }

                    fitMapToPoints(view, allRenderedPoints)
                    view.invalidate()
                }
            },
        )
        FilledTonalButton(
            onClick = {
                ensureOsmConfigured(context)
                map.tileProvider.clearTileCache()
                map.setTileSource(TileSourceFactory.MAPNIK)
                retryToken += 1
                map.invalidate()
            },
            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(8.dp),
        ) {
            Text("Retry map", fontSize = 12.sp)
        }
    }
}
