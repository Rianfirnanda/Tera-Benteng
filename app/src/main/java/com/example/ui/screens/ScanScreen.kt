package com.example.ui.screens

import android.graphics.Bitmap
import com.example.utils.ScanShot
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.QrCodeScanner
import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.LiveGpsReading
import com.example.data.TaskStatus
import com.example.ui.components.LiveQrScannerView
import com.example.ui.components.MessageBox
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.ScreenTitle
import com.example.utils.LocationHelper
import com.example.utils.QrMatcher
import com.example.utils.RoomGeofenceCheck
import kotlinx.coroutines.launch

sealed interface ScanResult {
    data class Open(val task: CheckpointTask) : ScanResult
    data class Refused(val message: String) : ScanResult
}

/** Aturan sebelum lokasi diperiksa: dikenal, sudah waktunya, dan sesuai urutan patroli. */
fun checkScan(raw: String, tasks: List<CheckpointTask>): ScanResult {
    val task = QrMatcher.findMatchingCheckpoint(raw, tasks)
        ?: return ScanResult.Refused("QR ini bukan tugas Anda.")
    task.doneBy?.let { return ScanResult.Refused("${task.title} sudah dikerjakan $it (${task.completedAt.orEmpty()}).") }
    if (task.status == TaskStatus.DONE) return ScanResult.Refused("${task.title} sudah selesai (${task.completedAt.orEmpty()}).")
    if (task.division == Division.SECURITY && task.status != TaskStatus.REJECTED) {
        val next = tasks.filter { it.status != TaskStatus.DONE && it.status != TaskStatus.REJECTED }.minByOrNull { it.routeOrder }
        if (next != null && next.routeOrder < task.routeOrder) return ScanResult.Refused("Patroli ${next.title} dulu.")
    }
    return ScanResult.Open(task)
}

@Composable
fun ScanScreen(
    tasks: List<CheckpointTask>,
    title: String = "Scan QR",
    onRefreshGps: suspend () -> LiveGpsReading,
    onMatched: (CheckpointTask) -> Unit
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val currentTasks by rememberUpdatedState(tasks)
    var message by remember { mutableStateOf<String?>(null) }
    var checking by remember { mutableStateOf(false) }
    var hasCamera by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    val permissions = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        hasCamera = it[Manifest.permission.CAMERA] ?: hasCamera
        if (!hasCamera) message = "Izinkan kamera di pengaturan HP untuk memindai QR."
    }
    val ask = {
        permissions.launch(
            arrayOf(Manifest.permission.CAMERA, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        )
    }
    LaunchedEffect(Unit) { if (!hasCamera || !LocationHelper.hasLocationPermission(context)) ask() }

    var frame by remember { mutableStateOf<Bitmap?>(null) }

    fun onCode(raw: String) {
        if (checking) return
        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        when (val result = checkScan(raw, currentTasks)) {
            is ScanResult.Refused -> message = result.message
            is ScanResult.Open -> scope.launch {
                checking = true
                message = null
                // Lokasi juga dipakai untuk cap foto, jadi selalu dibaca ulang di titik ini.
                val gps = if (result.task.hasCoordinates) onRefreshGps() else null
                val place = gps?.let { QrMatcher.evaluateRoomGeofence(result.task, it) }
                checking = false
                if (place is RoomGeofenceCheck.Blocked) message = place.message
                else {
                    if (gps == null) launch { onRefreshGps() }
                    frame?.let { ScanShot.save(context, result.task.id, it) }
                    onMatched(result.task)
                }
            }
        }
    }

    Column(Modifier.fillMaxSize().padding(start = 16.dp, end = 16.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ScreenTitle(title, icon = Icons.Rounded.QrCodeScanner)
        Box(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
            if (hasCamera) {
                LiveQrScannerView(
                    isScanningActive = message == null && !checking,
                    onCodeScanned = ::onCode,
                    modifier = Modifier.fillMaxSize(),
                    hintText = "Arahkan ke stiker QR",
                    onFrame = { frame = it }
                )
            } else {
                Text("Kamera belum diizinkan")
            }
            if (checking) CircularProgressIndicator()
        }
        message?.let {
            MessageBox(it)
            PrimaryFlatButton(if (hasCamera) "Pindai lagi" else "Izinkan kamera", onClick = { message = null; if (!hasCamera) ask() })
        }
    }
}
