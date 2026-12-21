package com.example.ui.screens.cleaning

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.CheckpointTask
import com.example.data.ProofMode
import com.example.data.TaskStatus
import com.example.ui.components.BpsInstitutionalHeader
import com.example.ui.components.CardSectionBanner
import com.example.ui.components.FlatCard
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.TaskStatusChip
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import java.io.File

@Composable
fun CleaningChecklistScreen(
    task: CheckpointTask,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onToggleItem: (taskId: String, itemId: String) -> Unit,
    onChangeProofMode: (taskId: String, mode: ProofMode) -> Unit,
    onSavePhoto: (task: CheckpointTask, isBefore: Boolean, sourceFile: File) -> Unit,
    onSubmitComplete: suspend (taskId: String, note: String) -> Result<Unit>,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status
    var noteText by remember(task.id) {
        mutableStateOf(if (task.status == TaskStatus.REJECTED) "" else (task.note ?: ""))
    }
    var pendingCaptureIsBefore by remember { mutableStateOf(false) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var cameraNotice by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var submitError by remember { mutableStateOf<String?>(null) }

    val checkedCount = task.checklist.count { it.isChecked }
    val totalChecklist = task.checklist.size
    val allChecklistChecked = checkedCount == totalChecklist && totalChecklist > 0

    val hasRequiredPhotos = when (task.proofMode) {
        ProofMode.AFTER_ONLY -> !task.afterPhotoPath.isNullOrBlank()
        ProofMode.BEFORE_AFTER -> !task.beforePhotoPath.isNullOrBlank() && !task.afterPhotoPath.isNullOrBlank()
    }
    val canSubmit = allChecklistChecked && hasRequiredPhotos

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            onSavePhoto(task, pendingCaptureIsBefore, file)
            cameraNotice = null
        } else {
            cameraNotice = "Pengambilan foto dibatalkan."
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            runCatching {
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(
                    context,
                    if (pendingCaptureIsBefore) "before_${task.qrCode}" else "after_${task.qrCode}"
                )
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                cameraNotice = "Kamera perangkat tidak dapat dibuka."
            }
        } else {
            cameraNotice = "Izin kamera wajib untuk mengambil foto bukti langsung (tanpa galeri)."
        }
    }

    fun launchCameraCapture(isBefore: Boolean) {
        pendingCaptureIsBefore = isBefore
        val hasCam = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED
        if (hasCam) {
            runCatching {
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(
                    context,
                    if (isBefore) "before_${task.qrCode}" else "after_${task.qrCode}"
                )
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                cameraNotice = "Kamera tidak tersedia pada perangkat ini."
            }
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Header Biru Institusional BPS dengan tombol kembali (Hal. 1 kanan)
        BpsInstitutionalHeader(onBack = onBack)

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                FlatCard(contentPadding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.QrCode2,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(32.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Checklist Ruangan (QR)",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = task.title,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                        TaskStatusChip(status = task.status)
                    }
                }
            }

            // Kartu Informasi Pekerjaan (Hal. 1 kanan)
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    CardSectionBanner(
                        title = "Informasi Pekerjaan",
                        icon = Icons.Rounded.Schedule
                    )
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Area / Zona", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(task.area, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = MaterialTheme.colorScheme.onSurface)
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Jadwal & SLA", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${task.scheduleWindow} • ${task.slaMinutes} mnt", style = MaterialTheme.typography.bodySmall.tabular().copy(fontWeight = FontWeight.SemiBold), color = MaterialTheme.colorScheme.onSurface)
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Kode QR", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(task.qrCode, style = MaterialTheme.typography.bodySmall.tabular().copy(fontWeight = FontWeight.SemiBold), color = MaterialTheme.colorScheme.primary)
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Frekuensi", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(task.frequency.label, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = MaterialTheme.colorScheme.onSurface)
                        }
                    }
                }
            }

        if (task.status == TaskStatus.REJECTED) {
            item {
                val reasonText = task.rejectionReason?.takeIf { it.isNotBlank() }
                    ?: "Supervisor meminta perbaikan bukti foto atau checklist."
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.errorContainer, RoundedCornerShape(10.dp))
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    Icon(
                        imageVector = Icons.Rounded.ErrorOutline,
                        contentDescription = null,
                        tint = statusColors.dangerText
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Tugas ditolak — perlu perbaikan",
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                            color = statusColors.dangerText
                        )
                        Text(
                            text = reasonText,
                            style = MaterialTheme.typography.bodySmall,
                            color = statusColors.dangerText
                        )
                        Text(
                            text = "Lengkapi checklist, ambil foto ulang bila perlu, lalu kirim ulang untuk audit.",
                            style = MaterialTheme.typography.labelSmall,
                            color = statusColors.dangerText.copy(alpha = 0.85f)
                        )
                    }
                }
            }
        }

        // Dynamic SOP Checklist Card (Hal. 1 kanan)
        item {
            FlatCard(contentPadding = PaddingValues(0.dp)) {
                CardSectionBanner(
                    title = "Checklist Pekerjaan ($checkedCount/$totalChecklist)",
                    icon = Icons.Rounded.CheckCircle
                )
                task.checklist.forEachIndexed { index, item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onToggleItem(task.id, item.id) }
                            .heightIn(min = 52.dp)
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = item.isChecked,
                            onCheckedChange = { onToggleItem(task.id, item.id) },
                            colors = CheckboxDefaults.colors(
                                checkedColor = statusColors.success,
                                uncheckedColor = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        )
                        Text(
                            text = item.label,
                            style = MaterialTheme.typography.bodyMedium.copy(
                                fontWeight = if (item.isChecked) FontWeight.Medium else FontWeight.Normal
                            ),
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (index < task.checklist.lastIndex) {
                        HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                    }
                }
            }
        }

        // Proof Mode selector
        item {
            FlatCard(contentPadding = PaddingValues(12.dp)) {
                Text(
                    text = "Mode bukti foto (kamera langsung, tanpa galeri)",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ProofMode.entries.forEach { mode ->
                        val selected = task.proofMode == mode
                        FilterChip(
                            selected = selected,
                            onClick = { onChangeProofMode(task.id, mode) },
                            label = {
                                Text(
                                    text = if (mode == ProofMode.AFTER_ONLY) "Sesudah (rutin)" else "Sebelum & sesudah",
                                    style = MaterialTheme.typography.labelMedium
                                )
                            },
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
            }
        }

        // Photo Proof section: berdampingan Sebelum & Sesudah (Hal. 1 kanan)
        item {
            FlatCard(contentPadding = PaddingValues(0.dp)) {
                CardSectionBanner(
                    title = "Foto Bukti Kegiatan",
                    icon = Icons.Rounded.CameraAlt
                )
                Column(modifier = Modifier.padding(12.dp)) {
                    if (!allChecklistChecked) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(statusColors.warningContainer, RoundedCornerShape(8.dp))
                                .padding(10.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Lock,
                                    contentDescription = null,
                                    tint = statusColors.warningText,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "Centang seluruh item checklist wajib ($checkedCount/$totalChecklist) untuk membuka kamera bukti.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = statusColors.warningText
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                    }

                    if (task.proofMode == ProofMode.BEFORE_AFTER) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Sebelum",
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                LocalPhotoPreview(
                                    photoPath = task.beforePhotoPath,
                                    contentDescription = "Foto bukti sebelum pembersihan",
                                    placeholderText = "Belum ada foto",
                                    height = 140.dp
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                PrimaryFlatButton(
                                    text = "Foto Sebelum",
                                    onClick = { launchCameraCapture(true) },
                                    enabled = allChecklistChecked,
                                    leadingIcon = Icons.Rounded.CameraAlt,
                                    modifier = Modifier.testTag("cs_camera_before_button")
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Sesudah",
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = statusColors.successText
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                LocalPhotoPreview(
                                    photoPath = task.afterPhotoPath,
                                    contentDescription = "Foto bukti sesudah pembersihan",
                                    placeholderText = "Belum ada foto",
                                    height = 140.dp
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                PrimaryFlatButton(
                                    text = "Foto Sesudah",
                                    onClick = { launchCameraCapture(false) },
                                    enabled = allChecklistChecked,
                                    leadingIcon = Icons.Rounded.CameraAlt,
                                    modifier = Modifier.testTag("cs_camera_after_button")
                                )
                            }
                        }
                    } else {
                        Text(
                            text = "Foto Sesudah",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = statusColors.successText
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        LocalPhotoPreview(
                            photoPath = task.afterPhotoPath,
                            contentDescription = "Foto bukti sesudah pembersihan",
                            placeholderText = "Belum ada foto Sesudah",
                            height = 170.dp
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        PrimaryFlatButton(
                            text = "Ambil foto Sesudah",
                            onClick = { launchCameraCapture(false) },
                            enabled = allChecklistChecked,
                            leadingIcon = Icons.Rounded.CameraAlt,
                            modifier = Modifier.testTag("cs_camera_after_button")
                        )
                    }

                    if (cameraNotice != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = cameraNotice!!,
                            style = MaterialTheme.typography.bodySmall,
                            color = statusColors.warningText
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Watermark permanen otomatis ditambahkan: tanggal, jam WIB, dan koordinat GPS.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Notes & Submit
        item {
            OutlinedTextField(
                value = noteText,
                onValueChange = { noteText = it },
                label = { Text("Catatan petugas (opsional)") },
                placeholder = { Text("Contoh: area sudah kering dan bebas bau") },
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))
            if (isSubmitting || uploadStatusText != null) {
                FlatCard {
                    Text(
                        text = uploadStatusText ?: "Mengunggah foto bukti ke cloud...",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    com.example.ui.components.FlatProgressBar(
                        progress = uploadProgress ?: 0.15f,
                        indicatorColor = MaterialTheme.colorScheme.primary
                    )
                }
                Spacer(modifier = Modifier.height(10.dp))
            }
            if (submitError != null) {
                Text(
                    text = submitError!!,
                    style = MaterialTheme.typography.bodySmall,
                    color = statusColors.dangerText
                )
                Spacer(modifier = Modifier.height(6.dp))
            }
            PrimaryFlatButton(
                text = when {
                    isSubmitting -> "Mengunggah & mengirim..."
                    submitError != null -> "Coba lagi kirim laporan"
                    task.status == TaskStatus.REJECTED -> "Kirim ulang hasil perbaikan"
                    else -> "Kirim laporan ke Firebase"
                },
                onClick = {
                    scope.launch {
                        isSubmitting = true
                        submitError = null
                        val res = onSubmitComplete(task.id, noteText)
                        isSubmitting = false
                        if (res.isSuccess) {
                            onBack()
                        } else {
                            submitError = res.exceptionOrNull()?.message
                                ?: "Gagal mengirim laporan. Silakan coba lagi."
                        }
                    }
                },
                enabled = canSubmit && !isSubmitting,
                leadingIcon = Icons.Rounded.CheckCircle,
                containerColor = statusColors.success,
                modifier = Modifier.testTag("cs_submit_checklist_button")
            )
            Spacer(modifier = Modifier.height(20.dp))
        }
        }
    }
}
