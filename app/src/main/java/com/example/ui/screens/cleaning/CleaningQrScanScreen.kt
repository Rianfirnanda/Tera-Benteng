package com.example.ui.screens.cleaning

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.ui.components.AddCheckpointSheet
import com.example.ui.components.FlatCard
import com.example.ui.components.LiveQrScannerView
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.TaskStatusChip
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.QrMatcher
import com.example.utils.RoomGeofenceCheck
import kotlinx.coroutines.launch

@Composable
fun CleaningQrScanScreen(
    tasks: List<CheckpointTask>,
    canManageCheckpoints: Boolean,
    gpsReading: LiveGpsReading,
    onRefreshGps: suspend () -> LiveGpsReading,
    onSelectRoomQr: (CheckpointTask) -> Unit,
    onCreateCheckpoint: (
        qrCode: String,
        title: String,
        area: String,
        frequency: TaskFrequency,
        scheduleWindow: String,
        proofMode: ProofMode,
        routeOrder: Int,
        checklistItems: List<String>,
        latitude: Double?,
        longitude: Double?,
        radiusMeters: Int?
    ) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status
    val latestGps by rememberUpdatedState(gpsReading)

    var showAddSheet by remember { mutableStateOf(false) }
    var isScanningActive by remember { mutableStateOf(true) }
    var unknownQrValue by remember { mutableStateOf<String?>(null) }
    var gpsBlockNotice by remember { mutableStateOf<String?>(null) }
    var isRefreshingGps by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        onRefreshGps()
    }

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Scan QR ruangan",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Arahkan kamera ke stiker QR yang dibuat di Dashboard Web atau pilih titik di bawah.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        item {
            FlatCard(contentPadding = PaddingValues(12.dp)) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(250.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(statusColors.surface2)
                        .border(2.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    if (hasCameraPermission) {
                        LiveQrScannerView(
                            isScanningActive = isScanningActive && !showAddSheet,
                            hintText = if (isScanningActive) {
                                "Arahkan kamera ke kode QR ruangan"
                            } else {
                                "Pemindaian dijeda"
                            },
                            onCodeScanned = { rawCode ->
                                val match = QrMatcher.findMatchingCheckpoint(rawCode, tasks)
                                if (match != null) {
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    val geoCheck = if (match.status == TaskStatus.DONE) {
                                        RoomGeofenceCheck.Allowed(null, null)
                                    } else {
                                        QrMatcher.evaluateRoomGeofence(match, latestGps)
                                    }
                                    when (geoCheck) {
                                        is RoomGeofenceCheck.Allowed -> {
                                            isScanningActive = false
                                            unknownQrValue = null
                                            gpsBlockNotice = null
                                            onSelectRoomQr(match)
                                        }
                                        is RoomGeofenceCheck.Blocked -> {
                                            isScanningActive = false
                                            unknownQrValue = null
                                            gpsBlockNotice = geoCheck.message
                                        }
                                    }
                                } else {
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    isScanningActive = false
                                    gpsBlockNotice = null
                                    unknownQrValue = rawCode
                                }
                            },
                            modifier = Modifier.fillMaxSize()
                        )
                    } else {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(16.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.QrCodeScanner,
                                contentDescription = "Area pemindaian QR",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(48.dp)
                            )
                            Text(
                                text = "Aktifkan izin kamera untuk memindai QR langsung",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                unknownQrValue?.let { scanned ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.errorContainer, RoundedCornerShape(8.dp))
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ErrorOutline,
                            contentDescription = null,
                            tint = statusColors.dangerText,
                            modifier = Modifier.size(18.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "QR tidak dikenal: $scanned",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = statusColors.dangerText
                            )
                            Text(
                                text = "Pastikan stiker QR sudah dibuat di Dashboard Web pada divisi Cleaning Service.",
                                style = MaterialTheme.typography.bodySmall,
                                color = statusColors.dangerText
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    SecondaryFlatButton(
                        text = "Pindai ulang kode QR",
                        leadingIcon = Icons.Rounded.Refresh,
                        onClick = {
                            unknownQrValue = null
                            isScanningActive = true
                        },
                        modifier = Modifier.testTag("cs_qr_rescan_button")
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }

                gpsBlockNotice?.let { notice ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.errorContainer, RoundedCornerShape(8.dp))
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MyLocation,
                            contentDescription = null,
                            tint = statusColors.dangerText,
                            modifier = Modifier.size(18.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Di luar radius GPS ruangan",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = statusColors.dangerText
                            )
                            Text(
                                text = notice,
                                style = MaterialTheme.typography.bodySmall,
                                color = statusColors.dangerText
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SecondaryFlatButton(
                            text = if (isRefreshingGps) "Memuat..." else "Segarkan GPS",
                            leadingIcon = Icons.Rounded.MyLocation,
                            enabled = !isRefreshingGps,
                            onClick = {
                                scope.launch {
                                    isRefreshingGps = true
                                    val fresh = onRefreshGps()
                                    isRefreshingGps = false
                                    if (fresh.hasFix && !fresh.isMockDetected) {
                                        gpsBlockNotice = null
                                        isScanningActive = true
                                    }
                                }
                            },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("cs_qr_refresh_gps_button")
                        )
                        SecondaryFlatButton(
                            text = "Pindai ulang",
                            leadingIcon = Icons.Rounded.Refresh,
                            onClick = {
                                gpsBlockNotice = null
                                isScanningActive = true
                            },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("cs_qr_gps_rescan_button")
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                }

                if (!hasCameraPermission) {
                    PrimaryFlatButton(
                        text = "Izinkan kamera pemindai",
                        onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                        leadingIcon = Icons.Rounded.CameraAlt,
                        modifier = Modifier.testTag("cs_qr_enable_camera")
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val gpsTone = when {
                        gpsReading.isMockDetected || !gpsReading.isPermissionGranted -> StatusTone.DANGER
                        !gpsReading.hasFix -> StatusTone.WARNING
                        else -> StatusTone.SUCCESS
                    }
                    val gpsChipLabel = when {
                        gpsReading.isMockDetected -> "Fake GPS terdeteksi"
                        !gpsReading.isPermissionGranted -> "Izin GPS nonaktif"
                        !gpsReading.hasFix -> "Mencari sinyal GPS"
                        else -> "GPS aktif ≤ ${OfficeConfig.activeRadiusMeters.toInt()} m"
                    }
                    StatusChip(
                        label = gpsChipLabel,
                        icon = if (gpsTone == StatusTone.SUCCESS) Icons.Rounded.CheckCircle else Icons.Rounded.MyLocation,
                        tone = gpsTone
                    )
                    Text(
                        text = "Anti-galeri aktif",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        item {
            SectionHeader(title = "Titik QR terdaftar (${tasks.size})")
        }

        if (tasks.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada titik QR ruangan yang tersinkron.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = if (canManageCheckpoints) {
                            "Daftarkan ruangan pertama agar kode QR dan checklist langsung tersinkron ke Web Dashboard."
                        } else {
                            "Hubungi Supervisor/Manager untuk membuat titik QR ruangan di Dashboard Web. Daftar akan otomatis muncul di sini."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (canManageCheckpoints) {
                        Spacer(modifier = Modifier.height(12.dp))
                        PrimaryFlatButton(
                            text = "Tambah titik QR ruangan",
                            leadingIcon = Icons.Rounded.Add,
                            onClick = { showAddSheet = true },
                            modifier = Modifier.testTag("cs_add_checkpoint_button")
                        )
                    }
                }
            }
        } else {
            itemsIndexed(
                items = tasks,
                key = { index, item -> "${item.id.ifBlank { "qr" }}_$index" }
            ) { _, task ->
                val roomGeo = remember(task, gpsReading) {
                    QrMatcher.evaluateRoomGeofence(task, gpsReading)
                }
                Surface(
                    onClick = {
                        if (task.status != TaskStatus.DONE && roomGeo is RoomGeofenceCheck.Blocked) {
                            gpsBlockNotice = roomGeo.message
                            unknownQrValue = null
                        } else {
                            gpsBlockNotice = null
                            onSelectRoomQr(task)
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 68.dp)
                        .testTag("cs_qr_item_${task.qrCode}"),
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(
                        1.dp,
                        if (task.status == com.example.data.TaskStatus.REJECTED) {
                            MaterialTheme.colorScheme.error.copy(alpha = 0.6f)
                        } else {
                            MaterialTheme.colorScheme.outline
                        }
                    ),
                    tonalElevation = 0.dp,
                    shadowElevation = 0.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(MaterialTheme.colorScheme.primaryContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.QrCode2,
                                contentDescription = "Kode QR ${task.qrCode}",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = task.title,
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "QR: ${task.qrCode} • ${task.frequency.label}",
                                style = MaterialTheme.typography.bodySmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (task.hasCoordinates) {
                                val (geoText, geoColor) = when (roomGeo) {
                                    is RoomGeofenceCheck.Allowed -> {
                                        "GPS: ${roomGeo.distanceMeters} m ≤ ${roomGeo.radiusMeters} m" to statusColors.successText
                                    }
                                    is RoomGeofenceCheck.Blocked -> {
                                        if (roomGeo.distanceMeters != null) {
                                            "GPS: ${roomGeo.distanceMeters} m > ${roomGeo.radiusMeters} m" to statusColors.dangerText
                                        } else {
                                            "GPS wajib aktif ≤ ${roomGeo.radiusMeters ?: (task.radiusMeters ?: 25)} m" to statusColors.warningText
                                        }
                                    }
                                }
                                Text(
                                    text = geoText,
                                    style = MaterialTheme.typography.labelSmall.tabular(),
                                    color = geoColor
                                )
                            }
                            if (!task.rejectionReason.isNullOrBlank() &&
                                task.status == com.example.data.TaskStatus.REJECTED
                            ) {
                                Text(
                                    text = "Revisi: ${task.rejectionReason}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = statusColors.dangerText
                                )
                            }
                        }
                        TaskStatusChip(status = task.status)
                    }
                }
            }

            if (canManageCheckpoints) {
                item {
                    SecondaryFlatButton(
                        text = "Tambah titik QR baru",
                        leadingIcon = Icons.Rounded.Add,
                        onClick = { showAddSheet = true },
                        modifier = Modifier.testTag("cs_add_checkpoint_secondary")
                    )
                }
            } else {
                item {
                    Text(
                        text = "Titik QR baru dibuat & dicetak oleh Supervisor/Manager melalui Dashboard Web dan otomatis sinkron di daftar ini.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 4.dp)
                    )
                }
            }
        }
    }

    if (showAddSheet && canManageCheckpoints) {
        AddCheckpointSheet(
            division = Division.CLEANING,
            suggestedOrder = tasks.size + 1,
            gpsReading = gpsReading,
            onRefreshGps = { onRefreshGps() },
            onSubmit = { qr, title, area, freq, window, proof, order, items, lat, lng, radius ->
                onCreateCheckpoint(qr, title, area, freq, window, proof, order, items, lat, lng, radius)
                showAddSheet = false
            },
            onDismiss = { showAddSheet = false }
        )
    }
}
