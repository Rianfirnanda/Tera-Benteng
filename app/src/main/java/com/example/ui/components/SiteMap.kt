package com.example.ui.components

import com.example.data.OfficeConfig
import androidx.compose.material.icons.rounded.Business
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Path
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.PI
import kotlin.math.asinh
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.tan

data class MapPoint(val latitude: Double, val longitude: Double, val label: String = "", val color: Color = Color.Unspecified)

/** Posisi di peta dunia pada tingkat perbesaran [zoom], dalam satuan petak. */
internal fun worldTile(latitude: Double, longitude: Double, zoom: Int): Pair<Double, Double> {
    val n = (1 shl zoom).toDouble()
    return (longitude + 180) / 360 * n to (1 - asinh(tan(Math.toRadians(latitude))) / PI) / 2 * n
}

/** Lebar satu petak dalam meter di garis lintang ini. */
internal fun tileMeters(latitude: Double, zoom: Int): Double = 40_075_016.686 * cos(Math.toRadians(latitude)) / (1 shl zoom)

private const val MAX_IMAGE_ZOOM = 18
private val tileCache = LruCache<String, Bitmap>(60)

/** Gambar satelit Esri, sama dengan peta di web. Disimpan di HP supaya tetap tampil tanpa internet. */
private suspend fun tile(context: Context, z: Int, x: Int, y: Int): Bitmap? = withContext(Dispatchers.IO) {
    val key = "$z-$x-$y"
    tileCache.get(key) ?: runCatching {
        val file = File(File(context.cacheDir, "peta").apply { mkdirs() }, "$key.jpg")
        if (!file.exists()) {
            val conn = (URL("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/$z/$y/$x").openConnection() as HttpURLConnection)
                .apply { connectTimeout = 8_000; readTimeout = 10_000 }
            try {
                val part = File(file.path + ".part")
                conn.inputStream.use { input -> part.outputStream().use { input.copyTo(it) } }
                part.renameTo(file)
            } finally { conn.disconnect() }
        }
        BitmapFactory.decodeFile(file.path)?.also { tileCache.put(key, it) } ?: run { file.delete(); null }
    }.getOrNull()
}

/**
 * Peta satelit sekitar [center]. [radiusMeters] menggambar batas absen, [you] posisi pengguna,
 * dan [route] titik bernomor yang disambung garis. Tanpa internet, gambarnya diganti bidang polos.
 */
@Composable
fun SiteMap(
    center: MapPoint,
    description: String,
    modifier: Modifier = Modifier,
    height: Dp = 200.dp,
    radiusMeters: Double? = null,
    you: MapPoint? = null,
    route: List<MapPoint> = emptyList(),
    startZoom: Int = 18,
    controls: Boolean = true,
    onLocate: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val status = SipantauThemeTokens.status
    val density = LocalDensity.current.density
    val text = rememberTextMeasurer()
    val labelStyle = MaterialTheme.typography.labelSmall.copy(color = Color.White)
    var zoom by remember { mutableIntStateOf(startZoom) }
    val images = remember { mutableStateMapOf<String, ImageBitmap>() }
    BoxWithConstraints(
        modifier.fillMaxWidth().height(height).clip(MaterialTheme.shapes.medium).background(MaterialTheme.colorScheme.primaryContainer)
            .semantics { contentDescription = description }
    ) {
        val w = constraints.maxWidth
        val h = constraints.maxHeight
        val imageZoom = minOf(zoom, MAX_IMAGE_ZOOM)
        // Pada layar rapat, satu petak 256 titik digambar 128 dp supaya tetap tajam.
        val side = 128f * density * (1 shl (zoom - imageZoom))
        val (cx, cy) = worldTile(center.latitude, center.longitude, imageZoom)
        val x0 = floor(cx - w / 2 / side).toInt()
        val y0 = floor(cy - h / 2 / side).toInt()
        val x1 = ceil(cx + w / 2 / side).toInt()
        val y1 = ceil(cy + h / 2 / side).toInt()
        LaunchedEffect(imageZoom, x0, y0, x1, y1) {
            for (x in x0 until x1) for (y in y0 until y1) launch {
                val key = "$imageZoom-$x-$y"
                if (key !in images) tile(context, imageZoom, x, y)?.let { images[key] = it.asImageBitmap() }
            }
        }
        fun at(p: MapPoint): Offset {
            val (px, py) = worldTile(p.latitude, p.longitude, imageZoom)
            return Offset(w / 2 + ((px - cx) * side).toFloat(), h / 2 + ((py - cy) * side).toFloat())
        }
        Canvas(Modifier.fillMaxSize()) {
            for (x in x0 until x1) for (y in y0 until y1) images["$imageZoom-$x-$y"]?.let {
                drawImage(
                    it, dstSize = IntSize(ceil(side).toInt(), ceil(side).toInt()),
                    dstOffset = IntOffset((w / 2 + (x - cx) * side).toInt(), (h / 2 + (y - cy) * side).toInt())
                )
            }
            if (radiusMeters != null) {
                val r = (radiusMeters / tileMeters(center.latitude, imageZoom) * side).toFloat()
                drawCircle(Color(0xFF2F7FD0).copy(alpha = 0.22f), r, at(center))
                drawCircle(Color.White, r, at(center), style = Stroke(2.5.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(7.dp.toPx(), 5.dp.toPx()))))
            }
            route.zipWithNext().forEach { (a, b) ->
                drawLine(Color(0xFF22C55E), at(a), at(b), 4.dp.toPx(), StrokeCap.Round, PathEffect.dashPathEffect(floatArrayOf(9.dp.toPx(), 7.dp.toPx())))
            }
            route.forEach { p ->
                val spot = at(p)
                drawCircle(Color.White, 13.dp.toPx(), spot)
                drawCircle(if (p.color == Color.Unspecified) status.brand else p.color, 11.dp.toPx(), spot)
                val label = text.measure(p.label, labelStyle)
                drawText(label, topLeft = spot - Offset(label.size.width / 2f, label.size.height / 2f))
            }
            if (you != null) {
                val spot = at(you).let { Offset(it.x.coerceIn(12.dp.toPx(), w - 12.dp.toPx()), it.y.coerceIn(38.dp.toPx(), h - 6.dp.toPx())) }
                // Pin: ujung bawahnya tepat di posisi pengguna.
                val r = 11.dp.toPx()
                val head = spot - Offset(0f, r * 2.1f)
                val pin = Path().apply {
                    moveTo(spot.x, spot.y)
                    cubicTo(spot.x - r * 0.35f, spot.y - r * 0.9f, head.x - r, head.y + r * 0.8f, head.x - r, head.y)
                    arcTo(Rect(head, r), 180f, 180f, false)
                    cubicTo(head.x + r, head.y + r * 0.8f, spot.x + r * 0.35f, spot.y - r * 0.9f, spot.x, spot.y)
                    close()
                }
                drawPath(pin, you.color)
                drawPath(pin, Color.White, style = Stroke(2.dp.toPx()))
                drawCircle(Color.White, r * 0.38f, head)
            }
        }
        if (route.isEmpty() && controls) Row(
            Modifier.align(Alignment.TopCenter).padding(top = 8.dp).background(Color.White, RoundedCornerShape(10.dp)).padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(Icons.Rounded.Business, contentDescription = null, tint = Color(0xFF193F70), modifier = Modifier.size(18.dp))
            Text(OfficeConfig.activeOfficeName, style = MaterialTheme.typography.labelSmall, color = Color(0xFF14263D), maxLines = 1)
        }
        if (controls) Surface(
            Modifier.align(Alignment.CenterStart).padding(8.dp), shape = RoundedCornerShape(10.dp), color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp
        ) {
            Column {
                listOf(Triple(Icons.Rounded.Add, "Perbesar peta", 1), Triple(Icons.Rounded.Remove, "Perkecil peta", -1)).forEach { (icon, label, step) ->
                    Surface(onClick = { zoom = (zoom + step).coerceIn(15, 20) }, color = MaterialTheme.colorScheme.surface) {
                        Icon(icon, contentDescription = label, modifier = Modifier.padding(12.dp).size(24.dp))
                    }
                }
                if (onLocate != null) Surface(onClick = onLocate, color = MaterialTheme.colorScheme.surface) {
                    Icon(Icons.Rounded.MyLocation, contentDescription = "Perbarui lokasi saya", modifier = Modifier.padding(12.dp).size(24.dp))
                }
            }
        }
        if (radiusMeters != null) Text(
            "Radius ${radiusMeters.toInt()} m", Modifier.align(Alignment.BottomEnd).padding(8.dp).background(Color(0xFF1D63B8), CircleShape).padding(horizontal = 12.dp, vertical = 5.dp),
            style = MaterialTheme.typography.labelSmall, color = Color.White
        )
        if (images.isNotEmpty()) Text(
            "© Esri", Modifier.align(Alignment.BottomStart).background(Color.Black.copy(alpha = 0.45f)).padding(horizontal = 5.dp, vertical = 1.dp),
            style = MaterialTheme.typography.labelSmall, color = Color.White
        )
    }
}
