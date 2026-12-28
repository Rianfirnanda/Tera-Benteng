package com.example.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.example.data.OfficeConfig
import com.example.ui.components.GroupRow
import com.example.ui.components.MessageBox
import com.example.ui.components.SectionPanel
import kotlin.math.cos
import kotlin.math.hypot
import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.LocationOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.data.LiveGpsReading
import com.example.ui.SipantauSessionViewModel
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SubmitButton
import com.example.ui.theme.SipantauThemeTokens
import com.example.utils.LocationHelper
import kotlinx.coroutines.launch
import java.io.File

/** Yang perlu dilihat petugas sebelum menutup shift. */
data class DaySummary(val checkIn: String, val done: Int, val total: Int, val remaining: List<String>)

@Composable
fun CheckInScreen(
    gps: LiveGpsReading,
    uploadProgress: Float?,
    onRefreshGps: suspend () -> Unit,
    onSelfie: suspend (File) -> String?,
    onSubmit: suspend (selfiePath: String) -> Result<Unit>,
    onError: (String) -> Unit,
    onBack: () -> Unit,
    /** Diisi saat absen pulang: ringkasan hari kerja yang akan ditutup. */
    leaving: DaySummary? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val status = SipantauThemeTokens.status
    var selfie by rememberSaveable { mutableStateOf<String?>(null) }
    var searching by remember { mutableStateOf(false) }

    fun refresh() = scope.launch {
        searching = true
        onRefreshGps()
        searching = false
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh() }
    val locate: () -> Unit = {
        if (LocationHelper.hasLocationPermission(context)) refresh()
        else permission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
    LaunchedEffect(Unit) { locate() }

    val problem = SipantauSessionViewModel.gpsProblem(gps)
    val action = if (leaving == null) "Absen masuk" else "Absen pulang"
    Page {
        item { ScreenTitle(action, onBack = onBack) }
        if (leaving != null) item {
            SectionPanel("Ringkasan hari ini", Icons.AutoMirrored.Rounded.Assignment, contentPadding = PaddingValues(0.dp)) {
                GroupRow(showDivider = true, inset = 16.dp) {
                    Text("Absen masuk", Modifier.weight(1f)); Text(leaving.checkIn, style = MaterialTheme.typography.titleMedium)
                }
                GroupRow(showDivider = false, inset = 16.dp) {
                    Text("Tugas selesai", Modifier.weight(1f)); Text("${leaving.done} dari ${leaving.total}", style = MaterialTheme.typography.titleMedium)
                }
            }
        }
        if (leaving != null && leaving.remaining.isNotEmpty()) item {
            MessageBox("Belum selesai: ${leaving.remaining.joinToString(", ")}", danger = false)
        }
        item {
            SectionPanel("Lokasi", Icons.Rounded.LocationOn) {
                if (gps.hasFix && !searching) GeofenceMap(gps, Modifier.padding(bottom = 12.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    when {
                        searching -> CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp)
                        problem == null -> Icon(Icons.Rounded.CheckCircle, null, tint = status.successText, modifier = Modifier.size(24.dp))
                        else -> Icon(Icons.Rounded.LocationOff, null, tint = status.dangerText, modifier = Modifier.size(24.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(
                            when {
                                searching -> "Mencari lokasi..."
                                problem == null -> "Anda di area kantor"
                                else -> problem
                            },
                            style = MaterialTheme.typography.titleMedium,
                            color = if (problem != null && !searching) status.dangerText else MaterialTheme.colorScheme.onSurface
                        )
                        if (!searching && problem == null) Text(
                            "${gps.distanceMeters} m dari titik kantor", style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                if (!searching && problem != null) {
                    Spacer(Modifier.height(12.dp))
                    SecondaryFlatButton("Cari lokasi lagi", onClick = locate, contentColor = status.dangerText)
                }
            }
        }
        item {
            PhotoField("Swafoto", selfie, "selfie", selfie = true) { file ->
                scope.launch {
                    selfie = onSelfie(file)
                    if (selfie == null) onError("Foto gagal diproses. Ambil ulang.")
                }
            }
        }
        item {
            SubmitButton(
                text = action,
                enabled = problem == null && !searching && selfie != null,
                uploadProgress = uploadProgress,
                containerColor = status.gold,
                contentColor = status.onGold,
                onSubmit = { onSubmit(selfie.orEmpty()) },
                onSuccess = onBack
            )
        }
    }
}

/** Denah sederhana: lingkaran batas absen, titik kantor di tengah, dan posisi pengguna menurut GPS. */
@Composable
private fun GeofenceMap(gps: LiveGpsReading, modifier: Modifier = Modifier) {
    val status = SipantauThemeTokens.status
    val scheme = MaterialTheme.colorScheme
    val ok = gps.isInsideGeofence && !gps.isMockDetected
    val you = if (ok) status.success else status.sosRed
    val radius = OfficeConfig.activeRadiusMeters.coerceAtLeast(1.0)
    val east = (gps.longitude - OfficeConfig.activeLng) * 111_320 * cos(Math.toRadians(OfficeConfig.activeLat)) / radius
    val north = (gps.latitude - OfficeConfig.activeLat) * 110_540 / radius
    // Posisi yang jauh tetap digambar di tepi, searah dengan arah sebenarnya.
    val pull = 1.35 / maxOf(1.35, hypot(east, north))
    Box(
        modifier.fillMaxWidth().height(168.dp).clip(MaterialTheme.shapes.medium).background(scheme.primaryContainer)
            .semantics { contentDescription = "Posisi Anda ${gps.distanceMeters} meter dari kantor, batas ${radius.toInt()} meter" }
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val r = size.minDimension * 0.34f
            drawCircle(scheme.surface, r)
            drawCircle(scheme.primary, r, style = Stroke(2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 5.dp.toPx()))))
            val spot = center + Offset((east * pull).toFloat() * r, -(north * pull).toFloat() * r)
            drawRoundRect(status.brand, center - Offset(9.dp.toPx(), 9.dp.toPx()), Size(18.dp.toPx(), 18.dp.toPx()), CornerRadius(4.dp.toPx()))
            drawCircle(Color.White, 10.dp.toPx(), spot)
            drawCircle(you, 7.dp.toPx(), spot)
        }
        Column(Modifier.align(Alignment.BottomStart).padding(12.dp)) {
            MapKey(status.brand, "Kantor", RoundedCornerShape(3.dp))
            MapKey(you, "Anda", CircleShape)
        }
        Text(
            "Batas ${radius.toInt()} m", Modifier.align(Alignment.BottomEnd).padding(12.dp),
            style = MaterialTheme.typography.labelSmall, color = scheme.onPrimaryContainer
        )
    }
}

@Composable
private fun MapKey(color: Color, label: String, shape: Shape) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(Modifier.size(10.dp).background(color, shape))
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onPrimaryContainer)
    }
}
