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
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.ui.components.AddCheckpointSheet
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SecurityPatrolScreen(
    patrols: List<CheckpointTask>,
    onCapturePatrolPhoto: suspend (patrol: CheckpointTask, sourceFile: File) -> String?,
    onCompletePatrol: (patrol: CheckpointTask, conditionNote: String, photoPath: String?) -> Unit,
    onCreateCheckpoint: (
        qrCode: String,
        title: String,
        area: String,
        frequency: TaskFrequency,
        scheduleWindow: String,
        proofMode: ProofMode,
        routeOrder: Int,
        checklistItems: List<String>
    ) -> Unit,
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    val doneCount = patrols.count { it.status == TaskStatus.DONE }
    val totalCount = patrols.size
    val progress = if (totalCount > 0) doneCount.toFloat() / totalCount else 0f
    val nextPendingId = patrols.firstOrNull { it.status != TaskStatus.DONE }?.id

    var activePatrol by remember { mutableStateOf<CheckpointTask?>(null) }
    var showAddSheet by remember { mutableStateOf(false) }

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
            }
        }

        if (patrols.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada titik patroli di database Firestore.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Tambahkan titik patroli seperti Gerbang utama, Area parkir, Koridor Lantai 1, dan Halaman belakang.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    PrimaryFlatButton(
                        text = "Tambah titik patroli QR",
                        leadingIcon = Icons.Rounded.Add,
                        onClick = { showAddSheet = true },
                        modifier = Modifier.testTag("sec_add_patrol_button")
                    )
                }
            }
        } else {
            itemsIndexed(patrols, key = { _, item -> item.id }) { index, point ->
                val isDone = point.status == TaskStatus.DONE
                val isNextAllowed = point.id == nextPendingId
                val isLocked = !isDone && !isNextAllowed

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
                            }
                            when {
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
                            isNextAllowed -> {
                                PrimaryFlatButton(
                                    text = "Catat patroli titik ini",
                                    onClick = { activePatrol = point },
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

            item {
                SecondaryFlatButton(
                    text = "Tambah titik patroli baru",
                    leadingIcon = Icons.Rounded.Add,
                    onClick = { showAddSheet = true },
                    modifier = Modifier.testTag("sec_add_patrol_secondary")
                )
            }
        }
    }

    activePatrol?.let { point ->
        PatrolRecordSheet(
            patrol = point,
            onCapturePhoto = { file -> onCapturePatrolPhoto(point, file) },
            onConfirm = { conditionNote, photoPath ->
                onCompletePatrol(point, conditionNote, photoPath)
                activePatrol = null
            },
            onDismiss = { activePatrol = null }
        )
    }

    if (showAddSheet) {
        AddCheckpointSheet(
            division = Division.SECURITY,
            suggestedOrder = patrols.size + 1,
            onSubmit = { qr, title, area, freq, window, proof, order, items ->
                onCreateCheckpoint(qr, title, area, freq, window, proof, order, items)
                showAddSheet = false
            },
            onDismiss = { showAddSheet = false }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PatrolRecordSheet(
    patrol: CheckpointTask,
    onCapturePhoto: suspend (File) -> String?,
    onConfirm: (conditionNote: String, photoPath: String?) -> Unit,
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

            PrimaryFlatButton(
                text = "Kirim hasil patroli",
                onClick = {
                    val mergedNote = if (extraNote.isBlank()) {
                        "$selectedCondition • Kondisi titik patroli tercatat."
                    } else {
                        "$selectedCondition • $extraNote"
                    }
                    onConfirm(mergedNote, photoPath)
                },
                leadingIcon = Icons.Rounded.CheckCircle,
                containerColor = statusColors.success,
                modifier = Modifier.testTag("patrol_confirm_save_button")
            )
        }
    }
}
