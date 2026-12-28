package com.example.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import com.example.data.AttendanceState
import com.example.data.timeSpan
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.RadioButtonChecked
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Straighten
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material3.HorizontalDivider
import androidx.compose.ui.graphics.SolidColor
import com.example.data.CheckpointTask
import com.example.data.TaskStatus
import com.example.data.WorkTime
import com.example.ui.components.FlatCard
import com.example.ui.components.InfoRow
import com.example.ui.components.MapPoint
import com.example.ui.components.SiteMap
import com.example.ui.components.StatusPill
import com.example.ui.components.StatusTone
import com.example.ui.components.sheen
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import com.example.data.OfficeConfig
import com.example.ui.components.MessageBox
import com.example.ui.components.SectionPanel
import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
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
data class DaySummary(val officer: String, val shift: String, val tasks: List<CheckpointTask>)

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
    leaving: DaySummary? = null,
    attendance: AttendanceState = AttendanceState(),
    onOpenCheckOut: (() -> Unit)? = null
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
    val place: @Composable () -> Unit = {
        if (searching) Row(verticalAlignment = Alignment.CenterVertically) {
            CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp)
            Text("Mencari lokasi...", Modifier.padding(start = 12.dp))
        } else if (problem != null) Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Rounded.LocationOff, null, tint = status.dangerText, modifier = Modifier.size(24.dp))
                Text(problem, style = MaterialTheme.typography.titleMedium, color = status.dangerText)
            }
            SecondaryFlatButton("Cari lokasi lagi", onClick = locate, contentColor = status.dangerText)
        }
    }
    val valid = !searching && problem == null
    var finished by rememberSaveable { mutableStateOf(false) }
    // Selama pengiriman dari layar ini, formulirnya tetap tampil; kalau berganti isi, kepulangan ke Beranda ikut batal.
    var sendingHere by remember { mutableStateOf(false) }
    val map: @Composable (Modifier, Int, Boolean) -> Unit = { modifier, height, controls ->
        if (gps.hasFix && !searching) SiteMap(
            MapPoint(OfficeConfig.activeLat, OfficeConfig.activeLng),
            "Posisi Anda ${gps.distanceMeters} meter dari kantor, batas ${OfficeConfig.activeRadiusMeters.toInt()} meter",
            modifier, height.dp, radiusMeters = OfficeConfig.activeRadiusMeters,
            you = MapPoint(gps.latitude, gps.longitude, color = if (valid) status.success else status.sosRed), startZoom = if (controls) 19 else 18,
            controls = controls, onLocate = locate
        )
    }
    val photo: @Composable () -> Unit = {
        SectionPanel("Foto Selfie (Verifikasi)", Icons.Rounded.CameraAlt, contentPadding = PaddingValues(12.dp)) {
            PhotoField("", selfie, "selfie", selfie = true) { file ->
                scope.launch {
                    selfie = onSelfie(file)
                    if (selfie == null) onError("Foto gagal diproses. Ambil ulang.")
                }
            }
        }
    }
    val submit: @Composable (String) -> Unit = { text ->
        SubmitButton(
            text = text, enabled = valid && selfie != null, uploadProgress = uploadProgress, icon = Icons.Rounded.Check,
            containerColor = status.gold, contentColor = status.onGold,
            onSubmit = { sendingHere = true; onSubmit(selfie.orEmpty()).onFailure { sendingHere = false } }, onSuccess = { if (leaving == null) onBack() else finished = true }
        )
    }
    val validPill: @Composable () -> Unit = { if (valid) StatusPill("Dalam Area", StatusTone.SUCCESS, icon = Icons.Rounded.Check) }

    if (leaving == null) Page {
        item { ScreenTitle("Absensi Petugas", onBack, icon = Icons.AutoMirrored.Rounded.Assignment, plain = true) }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { StepTab("Check-in", active = true) }
                Box(Modifier.weight(1f).clip(MaterialTheme.shapes.medium).then(if (onOpenCheckOut != null) Modifier.clickable(onClick = onOpenCheckOut) else Modifier)) { StepTab("Check-out", active = false) }
            }
        }
        if (attendance.checkInTime != null && !sendingHere) {
            item {
                SectionPanel("Validasi Lokasi (Geofence)", Icons.Rounded.MyLocation, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp), badge = { StatusPill("Valid", StatusTone.SUCCESS, icon = Icons.Rounded.Check) }) {
                    InfoRow(Icons.Rounded.Schedule, "Check-in", "${attendance.dateLabel}, ${attendance.checkInTime}")
                    if (attendance.checkOutTime != null) InfoRow(Icons.Rounded.Schedule, "Check-out", attendance.checkOutTime)
                    InfoRow(Icons.Rounded.LocationOn, "Lokasi Anda", "Dalam Area Kantor", valueColor = status.successText)
                    InfoRow(Icons.Rounded.Straighten, "Jarak", "± ${attendance.gpsDistanceMeters} meter", last = true)
                }
            }
            item {
                SiteMap(
                    MapPoint(OfficeConfig.activeLat, OfficeConfig.activeLng), "Lokasi check-in ${attendance.gpsDistanceMeters} meter dari kantor", height = 210.dp,
                    radiusMeters = OfficeConfig.activeRadiusMeters, you = MapPoint(attendance.latitude, attendance.longitude, color = status.success), startZoom = 19
                )
            }
            item {
                SectionPanel("Foto Selfie (Verifikasi)", Icons.Rounded.CameraAlt, contentPadding = PaddingValues(12.dp)) {
                    LocalPhotoPreview(attendance.selfiePhotoPath, "Swafoto check-in", height = 240.dp, contentScale = ContentScale.Fit)
                }
            }
            return@Page
        }
        item {
            SectionPanel("Validasi Lokasi (Geofence)", Icons.Rounded.MyLocation, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp), badge = { if (valid) StatusPill("Valid", StatusTone.SUCCESS, icon = Icons.Rounded.Check) }) {
                if (valid) {
                    InfoRow(Icons.Rounded.LocationOn, "Lokasi Anda", "Dalam Area Kantor", valueColor = status.successText)
                    InfoRow(Icons.Rounded.RadioButtonChecked, "Radius Geofence", "${OfficeConfig.activeRadiusMeters.toInt()} meter")
                    InfoRow(Icons.Rounded.Straighten, "Jarak Saat Ini", "± ${gps.distanceMeters} meter", last = true)
                } else Box(Modifier.padding(vertical = 12.dp)) { place() }
            }
        }
        item { map(Modifier, 210, true) }
        item { photo() }
        item { submit("Simpan Absensi Check-in") }
    } else Page {
        val (done, rest) = leaving.tasks.partition { it.status == TaskStatus.DONE }
        item { ScreenTitle("Check-out (Selesai Shift)", onBack, icon = Icons.AutoMirrored.Rounded.Logout, subtitle = "Konfirmasi akhir kegiatan hari ini", plain = true) }
        item {
            FlatCard(contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                InfoRow(Icons.Rounded.CalendarMonth, "Tanggal", WorkTime.fullDate())
                InfoRow(Icons.Rounded.Person, "Petugas", leaving.officer)
                if (leaving.shift.isNotBlank()) InfoRow(Icons.Rounded.Schedule, "Shift", leaving.shift)
                InfoRow(
                    Icons.Rounded.TaskAlt, "Tugas Selesai", "${done.size} dari ${leaving.tasks.size} tugas (${if (leaving.tasks.isEmpty()) 100 else done.size * 100 / leaving.tasks.size}%)", last = true,
                    valueColor = if (rest.isEmpty()) status.successText else status.warningText
                )
            }
        }
        item {
            SectionPanel("Lokasi Check-out (GPS)", Icons.Rounded.LocationOn, contentPadding = PaddingValues(12.dp), badge = validPill) {
                if (!valid) place()
                else Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    map(Modifier.weight(1f), 160, false)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOfNotNull(
                            "Jarak ke Titik Kantor" to "± ${gps.distanceMeters} meter",
                            "Koordinat" to "%.6f, %.6f".format(java.util.Locale.US, gps.latitude, gps.longitude),
                            gps.accuracyMeters?.let { "Akurasi GPS" to "± ${it.toInt()} meter" }
                        ).forEach { (label, value) ->
                            Column {
                                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(value, style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                }
            }
        }
        if (done.isNotEmpty()) item {
            SectionPanel("Ringkasan Kegiatan Hari Ini", Icons.Rounded.TaskAlt, contentPadding = PaddingValues(horizontal = 14.dp)) {
                done.forEachIndexed { i, t ->
                    Row(Modifier.padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(Icons.Rounded.CheckCircle, null, tint = status.success, modifier = Modifier.size(20.dp))
                        Text(t.title, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                        Text(timeSpan(t.startedAt, t.completedAt.orEmpty()), style = MaterialTheme.typography.bodySmall)
                    }
                    if (i < done.lastIndex) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            }
        }
        if (rest.isNotEmpty()) item { MessageBox("Belum selesai: ${rest.joinToString(", ") { it.title }}", danger = false) }
        if (finished) {
            item {
                SectionPanel("Konfirmasi Check-out", Icons.Rounded.TaskAlt, contentPadding = PaddingValues(0.dp)) {
                    Row(Modifier.fillMaxWidth().background(status.successContainer).padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Icon(Icons.Rounded.CheckCircle, null, tint = status.success, modifier = Modifier.size(52.dp))
                        Column {
                            Text("Check-out Berhasil", style = MaterialTheme.typography.titleLarge)
                            Text(if (rest.isEmpty()) "Seluruh tugas pada shift ini selesai." else "${done.size} dari ${leaving.tasks.size} tugas selesai.", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
            item { PrimaryFlatButton("Selesai", onClick = onBack, containerColor = status.gold, contentColor = status.onGold, leadingIcon = Icons.Rounded.Check, modifier = Modifier.testTag("done")) }
        } else {
            item { photo() }
            item { submit("Check-out Sekarang") }
        }
    }
}

/** Dua langkah absen; yang sedang dikerjakan berwarna hijau. */
@Composable
private fun StepTab(label: String, active: Boolean) {
    val scheme = MaterialTheme.colorScheme
    val fg = if (active) Color.White else scheme.onSurfaceVariant
    Row(
        Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium)
            .background(if (active) sheen(SipantauThemeTokens.status.success) else SolidColor(scheme.surfaceVariant)).heightIn(min = 46.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)
    ) {
        Icon(if (active) Icons.Rounded.Check else Icons.AutoMirrored.Rounded.Logout, contentDescription = null, tint = fg, modifier = Modifier.size(20.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, color = fg)
    }
}
