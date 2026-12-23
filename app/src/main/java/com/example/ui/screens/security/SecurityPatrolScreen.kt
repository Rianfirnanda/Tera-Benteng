package com.example.ui.screens.security

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.ui.components.AddCheckpointSheet
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.LiveQrScannerView
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import com.example.utils.QrMatcher
import com.example.utils.RoomGeofenceCheck
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SecurityPatrolScreen(
    patrols: List<CheckpointTask>,
    canManageCheckpoints: Boolean,
    gpsReading: LiveGpsReading,
    onRefreshGps: suspend () -> LiveGpsReading,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onCapturePatrolPhoto: suspend (patrol: CheckpointTask, sourceFile: File) -> String?,
    onCompletePatrol: suspend (patrol: CheckpointTask, conditionNote: String, photoPath: String?) -> Result<Unit>,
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
    val statusColors = SipantauThemeTokens.status
    val scope = rememberCoroutineScope()
    val doneCount = patrols.count { it.status == TaskStatus.DONE }
    val totalCount = patrols.size
    val progress = if (totalCount > 0) doneCount.toFloat() / totalCount else 0f
    val nextPendingId = patrols.firstOrNull { it.status != TaskStatus.DONE }?.id

    var activePatrol by remember { mutableStateOf<CheckpointTask?>(null) }
    var showAddSheet by remember { mutableStateOf(false) }
    var showQrScannerSheet by remember { mutableStateOf(false) }
    var gpsBlockNotice by remember { mutableStateOf<String?>(null) }
    var isRefreshingGps by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        onRefreshGps()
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
                    text = "Patroli QR (Guard Tour)",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Pindai titik sesuai urutan rute, catat kondisi area, dan lampirkan foto bukti ber-watermark.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        item {
            FlatCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Ronde patroli saat ini",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "$doneCount/$totalCount titik (${(progress * 100).toInt()}%)",
                        style = MaterialTheme.typography.labelLarge.tabular(),
                        color = statusColors.successText
                    )
                }
                Spacer(modifier = Modifier.height(10.dp))
                FlatProgressBar(
                    progress = progress,
                    indicatorColor = statusColors.success
                )
                if (patrols.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    PrimaryFlatButton(
                        text = "Pindai QR titik patroli",
                        onClick = { showQrScannerSheet = true },
                        leadingIcon = Icons.Rounded.QrCodeScanner,
                        modifier = Modifier.testTag("sec_open_qr_scanner_button")
                    )
                }
                gpsBlockNotice?.let { notice ->
                    Spacer(modifier = Modifier.height(10.dp))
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
                                text = "Validasi GPS pos patroli gagal",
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
                    SecondaryFlatButton(
                        text = if (isRefreshingGps) "Memuat GPS..." else "Segarkan GPS",
                        leadingIcon = Icons.Rounded.MyLocation,
                        enabled = !isRefreshingGps,
                        onClick = {
                            scope.launch {
                                isRefreshingGps = true
                                val fresh = onRefreshGps()
                                isRefreshingGps = false
                                if (fresh.hasFix && !fresh.isMockDetected) {
                                    gpsBlockNotice = null
                                }
                            }
                        },
                        modifier = Modifier.testTag("sec_qr_refresh_gps_button")
                    )
                }
            }
        }

        if (patrols.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada titik patroli yang tersinkron.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = if (canManageCheckpoints) {
                            "Tambahkan titik patroli seperti Gerbang utama, Area parkir, Koridor Lantai 1, dan Halaman belakang."
                        } else {
                            "Hubungi Supervisor/Manager untuk membuat titik QR patroli di Dashboard Web."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (canManageCheckpoints) {
                        Spacer(modifier = Modifier.height(12.dp))
                        PrimaryFlatButton(
                            text = "Tambah titik patroli QR",
                            leadingIcon = Icons.Rounded.Add,
                            onClick = { showAddSheet = true },
                            modifier = Modifier.testTag("sec_add_patrol_button")
                        )
                    }
                }
            }
        } else {
            itemsIndexed(
                items = patrols,
                key = { index, item -> "${item.id.ifBlank { "patrol" }}_$index" }
            ) { index, point ->
                val isDone = point.status == TaskStatus.DONE
                val isRejected = point.status == TaskStatus.REJECTED
                val isNextAllowed = point.id == nextPendingId || isRejected
                val isLocked = !isDone && !isNextAllowed
                val pointGeo = remember(point, gpsReading) {
                    QrMatcher.evaluateRoomGeofence(point, gpsReading)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.Top
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.padding(top = 14.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        isDone -> statusColors.successContainer
                                        isNextAllowed -> MaterialTheme.colorScheme.primaryContainer
                                        else -> statusColors.surface2
                                    }
                                )
                                .border(
                                    width = 1.dp,
                                    color = when {
                                        isDone -> statusColors.success
                                        isNextAllowed -> MaterialTheme.colorScheme.primary
                                        else -> MaterialTheme.colorScheme.outline
                                    },
                                    shape = CircleShape
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            if (isDone) {
                                Icon(
                                    imageVector = Icons.Rounded.CheckCircle,
                                    contentDescription = "Selesai",
                                    tint = statusColors.success,
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                Text(
                                    text = "${point.routeOrder.takeIf { it > 0 } ?: (index + 1)}",
                                    style = MaterialTheme.typography.labelSmall.tabular().copy(fontWeight = FontWeight.SemiBold),
                                    color = if (isNextAllowed) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (index < patrols.lastIndex) {
                            Box(
                                modifier = Modifier
                                    .width(2.dp)
                                    .height(if (isDone) 78.dp else 120.dp)
                                    .background(
                                        if (isDone) statusColors.success.copy(alpha = 0.5f) else MaterialTheme.colorScheme.outline
                                    )
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(12.dp))

                    FlatCard(
                        modifier = Modifier.weight(1f),
                        borderColor = when {
                            isRejected -> MaterialTheme.colorScheme.error.copy(alpha = 0.6f)
                            isDone -> statusColors.success.copy(alpha = 0.4f)
                            isNextAllowed -> MaterialTheme.colorScheme.primary.copy(alpha = 0.6f)
                            else -> MaterialTheme.colorScheme.outline
                        }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = point.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = "QR: ${point.qrCode} • ${point.area}",
                                    style = MaterialTheme.typography.bodySmall.tabular(),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                if (point.hasCoordinates) {
                                    val (geoText, geoColor) = when (pointGeo) {
                                        is RoomGeofenceCheck.Allowed -> {
                                            "GPS: ${pointGeo.distanceMeters} m ≤ ${pointGeo.radiusMeters} m" to statusColors.successText
                                        }
                                        is RoomGeofenceCheck.Blocked -> {
                                            if (pointGeo.distanceMeters != null) {
                                                "GPS: ${pointGeo.distanceMeters} m > ${pointGeo.radiusMeters} m" to statusColors.dangerText
                                            } else {
                                                "GPS wajib aktif ≤ ${pointGeo.radiusMeters ?: (point.radiusMeters ?: 25)} m" to statusColors.warningText
                                            }
                                        }
                                    }
                                    Text(
                                        text = geoText,
                                        style = MaterialTheme.typography.labelSmall.tabular(),
                                        color = geoColor
                                    )
                                }
                            }
                            when {
                                isRejected -> StatusChip("Ditolak", Icons.Rounded.ErrorOutline, StatusTone.DANGER)
                                isDone -> StatusChip("Selesai", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                                isNextAllowed -> StatusChip("Berikutnya", Icons.Rounded.QrCodeScanner, StatusTone.PRIMARY)
                                else -> StatusChip("Terkunci", Icons.Rounded.Lock, StatusTone.NEUTRAL)
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        when {
                            isDone -> {
                                Text(
                                    text = "Waktu pindai: ${point.completedAt ?: "-"}",
                                    style = MaterialTheme.typography.bodySmall.tabular(),
                                    color = statusColors.successText
                                )
                                if (!point.note.isNullOrBlank()) {
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = point.note,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                if (!point.afterPhotoPath.isNullOrBlank()) {
                                    Spacer(modifier = Modifier.height(8.dp))
                                    LocalPhotoPreview(
                                        photoPath = point.afterPhotoPath,
                                        contentDescription = "Foto bukti patroli ${point.title}",
                                        height = 120.dp
                                    )
                                }
                            }
                            isRejected -> {
                                Text(
                                    text = "Revisi supervisor: ${point.rejectionReason?.takeIf { it.isNotBlank() } ?: "Mohon ambil ulang foto bukti patroli."}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = statusColors.dangerText
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                PrimaryFlatButton(
                                    text = "Ulangi patroli titik ini",
                                    onClick = {
                                        if (pointGeo is RoomGeofenceCheck.Blocked) {
                                            gpsBlockNotice = pointGeo.message
                                        } else {
                                            gpsBlockNotice = null
                                            activePatrol = point
                                        }
                                    },
                                    leadingIcon = Icons.Rounded.Refresh,
                                    containerColor = MaterialTheme.colorScheme.error,
                                    modifier = Modifier.testTag("sec_retry_patrol_${point.qrCode}")
                                )
                            }
                            isNextAllowed -> {
                                PrimaryFlatButton(
                                    text = "Catat patroli titik ini",
                                    onClick = {
                                        if (pointGeo is RoomGeofenceCheck.Blocked) {
                                            gpsBlockNotice = pointGeo.message
                                        } else {
                                            gpsBlockNotice = null
                                            activePatrol = point
                                        }
                                    },
                                    leadingIcon = Icons.Rounded.QrCodeScanner,
                                    modifier = Modifier.testTag("sec_scan_patrol_${point.qrCode}")
                                )
                            }
                            isLocked -> {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.RadioButtonUnchecked,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = "Selesaikan titik sebelumnya sesuai urutan rute.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (canManageCheckpoints) {
                item {
                    SecondaryFlatButton(
                        text = "Tambah titik patroli baru",
                        leadingIcon = Icons.Rounded.Add,
                        onClick = { showAddSheet = true },
                        modifier = Modifier.testTag("sec_add_patrol_secondary")
                    )
                }
            } else {
                item {
                    Text(
                        text = "Titik QR patroli baru dibuat & dicetak oleh Supervisor/Manager melalui Dashboard Web.",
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

    if (showQrScannerSheet) {
        PatrolQrScannerSheet(
            patrols = patrols,
            nextPendingId = nextPendingId,
            gpsReading = gpsReading,
            onRefreshGps = onRefreshGps,
            onMatched = { matched ->
                showQrScannerSheet = false
                gpsBlockNotice = null
                activePatrol = matched
            },
            onDismiss = { showQrScannerSheet = false }
        )
    }

    activePatrol?.let { point ->
        PatrolRecordSheet(
            patrol = point,
            uploadProgress = uploadProgress,
            uploadStatusText = uploadStatusText,
            onCapturePhoto = { file -> onCapturePatrolPhoto(point, file) },
            onConfirm = { conditionNote, photoPath ->
                val res = onCompletePatrol(point, conditionNote, photoPath)
                if (res.isSuccess) {
                    activePatrol = null
                }
                res
            },
            onDismiss = { activePatrol = null }
        )
    }

    if (showAddSheet && canManageCheckpoints) {
        AddCheckpointSheet(
            division = Division.SECURITY,
            suggestedOrder = patrols.size + 1,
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PatrolQrScannerSheet(
    patrols: List<CheckpointTask>,
    nextPendingId: String?,
    gpsReading: LiveGpsReading,
    onRefreshGps: suspend () -> LiveGpsReading,
    onMatched: (CheckpointTask) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status
    val latestGps by rememberUpdatedState(gpsReading)

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    var isScanningActive by remember { mutableStateOf(true) }
    var scanNotice by remember { mutableStateOf<String?>(null) }
    var scanNeedsGpsRefresh by remember { mutableStateOf(false) }
    var isRefreshingGps by remember { mutableStateOf(false) }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Pindai QR titik patroli",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "Arahkan kamera ke stiker QR yang dicetak dari Dashboard Web.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(260.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(statusColors.surface2)
                    .border(2.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                if (hasCameraPermission) {
                    LiveQrScannerView(
                        isScanningActive = isScanningActive,
                        hintText = "Arahkan kamera ke QR pos patroli",
                        onCodeScanned = { rawCode ->
                            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                            val match = QrMatcher.findMatchingCheckpoint(rawCode, patrols)
                            when {
                                match == null -> {
                                    isScanningActive = false
                                    scanNeedsGpsRefresh = false
                                    scanNotice = "QR tidak dikenal ($rawCode). Pastikan stiker berasal dari Dashboard Web divisi Security."
                                }
                                match.status == TaskStatus.DONE -> {
                                    isScanningActive = false
                                    scanNeedsGpsRefresh = false
                                    scanNotice = "Titik ${match.title} sudah selesai tercatat hari ini."
                                }
                                match.id != nextPendingId && match.status != TaskStatus.REJECTED -> {
                                    val nextTitle = patrols.firstOrNull { it.id == nextPendingId }?.title
                                    isScanningActive = false
                                    scanNeedsGpsRefresh = false
                                    scanNotice = "Titik ${match.title} masih terkunci. Pindai ${nextTitle ?: "titik sebelumnya"} terlebih dahulu sesuai urutan rute."
                                }
                                else -> {
                                    val geoCheck = QrMatcher.evaluateRoomGeofence(match, latestGps)
                                    when (geoCheck) {
                                        is RoomGeofenceCheck.Allowed -> {
                                            isScanningActive = false
                                            scanNeedsGpsRefresh = false
                                            onMatched(match)
                                        }
                                        is RoomGeofenceCheck.Blocked -> {
                                            isScanningActive = false
                                            scanNeedsGpsRefresh = true
                                            scanNotice = geoCheck.message
                                        }
                                    }
                                }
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
                            contentDescription = "Izin kamera QR patroli",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(48.dp)
                        )
                        Text(
                            text = "Aktifkan izin kamera untuk memindai QR titik patroli",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            if (!hasCameraPermission) {
                PrimaryFlatButton(
                    text = "Izinkan kamera",
                    onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                    leadingIcon = Icons.Rounded.CameraAlt,
                    modifier = Modifier.testTag("sec_qr_enable_camera")
                )
            }

            if (scanNotice != null) {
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
                    Text(
                        text = scanNotice!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = statusColors.dangerText
                    )
                }
                if (scanNeedsGpsRefresh) {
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
                                        scanNotice = null
                                        scanNeedsGpsRefresh = false
                                        isScanningActive = true
                                    }
                                }
                            },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("sec_qr_sheet_refresh_gps_button")
                        )
                        SecondaryFlatButton(
                            text = "Pindai ulang",
                            leadingIcon = Icons.Rounded.Refresh,
                            onClick = {
                                scanNotice = null
                                scanNeedsGpsRefresh = false
                                isScanningActive = true
                            },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("sec_qr_rescan_button")
                        )
                    }
                } else {
                    SecondaryFlatButton(
                        text = "Pindai ulang",
                        leadingIcon = Icons.Rounded.Refresh,
                        onClick = {
                            scanNotice = null
                            isScanningActive = true
                        },
                        modifier = Modifier.testTag("sec_qr_rescan_button")
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PatrolRecordSheet(
    patrol: CheckpointTask,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onCapturePhoto: suspend (File) -> String?,
    onConfirm: suspend (conditionNote: String, photoPath: String?) -> Result<Unit>,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status

    val conditions = listOf("Aman", "Perlu perhatian", "Ada gangguan")
    var selectedCondition by remember { mutableStateOf(conditions.first()) }
    var extraNote by remember { mutableStateOf("") }
    var photoPath by remember { mutableStateOf<String?>(null) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var submitError by remember { mutableStateOf<String?>(null) }
    val scannedAt = remember { "${SimpleDateFormat("HH.mm", Locale.getDefault()).format(Date())} WIB" }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                val saved = onCapturePhoto(file)
                if (saved != null) {
                    photoPath = saved
                    notice = null
                } else {
                    notice = "Foto gagal diproses. Coba ambil ulang dari kamera."
                }
            }
        } else {
            notice = "Pengambilan foto dibatalkan."
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            runCatching {
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "patrol_${patrol.qrCode}")
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                notice = "Kamera perangkat tidak dapat dibuka."
            }
        } else {
            notice = "Izin kamera diperlukan untuk bukti foto patroli."
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Konfirmasi patroli • ${patrol.title}",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "QR ${patrol.qrCode} • Waktu pindai: $scannedAt",
                style = MaterialTheme.typography.bodySmall.tabular(),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Text(
                text = "Kondisi area",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                conditions.forEach { condition ->
                    val selected = condition == selectedCondition
                    FilterChip(
                        selected = selected,
                        onClick = { selectedCondition = condition },
                        label = { Text(condition, style = MaterialTheme.typography.labelMedium) },
                        shape = CircleShape,
                        modifier = Modifier.heightIn(min = 48.dp),
                        border = BorderStroke(
                            1.dp,
                            if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                        ),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.primary
                        )
                    )
                }
            }

            OutlinedTextField(
                value = extraNote,
                onValueChange = { extraNote = it },
                label = { Text("Catatan kondisi area (opsional)") },
                placeholder = { Text("Contoh: pintu terkunci rapat, lampu menyala") },
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Text(
                text = "Foto bukti ber-watermark",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface
            )

            LocalPhotoPreview(
                photoPath = photoPath,
                contentDescription = "Pratinjau foto bukti patroli",
                placeholderText = "Ambil foto kondisi titik patroli",
                height = 160.dp
            )

            if (notice != null) {
                Text(text = notice!!, style = MaterialTheme.typography.bodySmall, color = statusColors.warningText)
            }

            PrimaryFlatButton(
                text = if (photoPath.isNullOrBlank()) "Ambil foto bukti" else "Ambil ulang foto bukti",
                onClick = {
                    val hasCam = ContextCompat.checkSelfPermission(
                        context,
                        Manifest.permission.CAMERA
                    ) == PackageManager.PERMISSION_GRANTED
                    if (hasCam) {
                        runCatching {
                            val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "patrol_${patrol.qrCode}")
                            pendingTempFile = file
                            takePictureLauncher.launch(uri)
                        }.onFailure {
                            notice = "Kamera tidak tersedia pada perangkat ini."
                        }
                    } else {
                        cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                },
                leadingIcon = Icons.Rounded.CameraAlt,
                modifier = Modifier.testTag("patrol_camera_photo_button")
            )

            if (isSubmitting || uploadStatusText != null) {
                FlatCard {
                    Text(
                        text = uploadStatusText ?: "Mengunggah foto bukti patroli...",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    FlatProgressBar(
                        progress = uploadProgress ?: 0.15f,
                        indicatorColor = MaterialTheme.colorScheme.primary
                    )
                }
            }

            if (submitError != null) {
                Text(text = submitError!!, style = MaterialTheme.typography.bodySmall, color = statusColors.dangerText)
            }

            PrimaryFlatButton(
                text = when {
                    isSubmitting -> "Mengunggah & menyimpan..."
                    submitError != null -> "Coba lagi kirim hasil patroli"
                    else -> "Kirim hasil patroli"
                },
                onClick = {
                    val mergedNote = if (extraNote.isBlank()) {
                        "$selectedCondition • Kondisi titik patroli tercatat."
                    } else {
                        "$selectedCondition • $extraNote"
                    }
                    scope.launch {
                        isSubmitting = true
                        submitError = null
                        val res = onConfirm(mergedNote, photoPath)
                        isSubmitting = false
                        if (res.isFailure) {
                            submitError = res.exceptionOrNull()?.message
                                ?: "Gagal mengirim hasil patroli. Coba lagi."
                        }
                    }
                },
                enabled = !isSubmitting,
                leadingIcon = Icons.Rounded.CheckCircle,
                containerColor = statusColors.success,
                modifier = Modifier.testTag("patrol_confirm_save_button")
            )
        }
    }
}
