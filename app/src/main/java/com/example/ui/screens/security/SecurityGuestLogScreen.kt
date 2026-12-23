package com.example.ui.screens.security

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.ui.components.FlatCard
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.MetricCell
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun SecurityGuestLogScreen(
    guests: List<GuestLogEntry>,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onCaptureIdPhoto: suspend (visitorName: String, sourceFile: File) -> String?,
    onAddGuest: suspend (name: String, originAndPurpose: String, badgeNumber: String, idCardPhotoPath: String?) -> Result<Unit>,
    onCheckOutGuest: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var showAddSheet by remember { mutableStateOf(false) }
    var selectedGuest by remember { mutableStateOf<GuestLogEntry?>(null) }
    val insideCount = guests.count { it.status == GuestStatus.INSIDE }
    val outCount = guests.count { it.status == GuestStatus.OUT }
    val statusColors = SipantauThemeTokens.status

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
                    text = "Logbook tamu digital",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Catat tamu masuk lengkap dengan foto KTP/identitas lewat kamera langsung.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        item {
            PrimaryFlatButton(
                text = "Tambah tamu masuk",
                onClick = { showAddSheet = true },
                leadingIcon = Icons.Rounded.PersonAdd,
                modifier = Modifier.testTag("sec_add_guest_button")
            )
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricCell(
                    value = insideCount.toString(),
                    label = "Di dalam",
                    valueColor = MaterialTheme.colorScheme.secondary,
                    modifier = Modifier.weight(1f)
                )
                MetricCell(
                    value = outCount.toString(),
                    label = "Keluar",
                    valueColor = statusColors.successText,
                    modifier = Modifier.weight(1f)
                )
                MetricCell(
                    value = guests.size.toString(),
                    label = "Total",
                    valueColor = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (guests.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada catatan tamu hari ini di Firestore.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            itemsIndexed(
                items = guests,
                key = { index, item -> "${item.id.ifBlank { "guest" }}_$index" }
            ) { _, guest ->
                FlatCard(onClick = { selectedGuest = guest }) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = guest.visitorName,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = guest.originAndPurpose,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (guest.status == GuestStatus.INSIDE) {
                            StatusChip(
                                label = "Di dalam",
                                icon = Icons.Rounded.Schedule,
                                tone = StatusTone.PRIMARY
                            )
                        } else {
                            StatusChip(
                                label = "Keluar",
                                icon = Icons.Rounded.CheckCircle,
                                tone = StatusTone.SUCCESS
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Kartu: ${guest.badgeNumber}",
                            style = MaterialTheme.typography.labelMedium.tabular().copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = if (guest.checkOutTime != null) {
                                "${guest.checkInTime} – ${guest.checkOutTime}"
                            } else {
                                "Masuk: ${guest.checkInTime}"
                            },
                            style = MaterialTheme.typography.bodySmall.tabular(),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    if (!guest.idCardPhotoPath.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        StatusChip(
                            label = "Foto KTP terlampir",
                            icon = Icons.Rounded.Badge,
                            tone = StatusTone.SUCCESS
                        )
                    }

                    if (guest.status == GuestStatus.INSIDE) {
                        Spacer(modifier = Modifier.height(12.dp))
                        SecondaryFlatButton(
                            text = "Catat waktu keluar",
                            onClick = { onCheckOutGuest(guest.id) },
                            leadingIcon = Icons.AutoMirrored.Rounded.Logout,
                            modifier = Modifier.testTag("sec_checkout_guest_${guest.id}")
                        )
                    }
                }
            }
        }
    }

    if (showAddSheet) {
        AddGuestBottomSheet(
            uploadProgress = uploadProgress,
            uploadStatusText = uploadStatusText,
            onCaptureIdPhoto = onCaptureIdPhoto,
            onSubmit = { name, origin, badge, photoPath ->
                val res = onAddGuest(name, origin, badge, photoPath)
                if (res.isSuccess) {
                    showAddSheet = false
                }
                res
            },
            onDismiss = { showAddSheet = false }
        )
    }

    selectedGuest?.let { guest ->
        GuestDetailSheet(
            guest = guest,
            onDismiss = { selectedGuest = null }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddGuestBottomSheet(
    uploadProgress: Float?,
    uploadStatusText: String?,
    onCaptureIdPhoto: suspend (visitorName: String, sourceFile: File) -> String?,
    onSubmit: suspend (String, String, String, String?) -> Result<Unit>,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status

    var name by remember { mutableStateOf("") }
    var origin by remember { mutableStateOf("") }
    var badge by remember { mutableStateOf("") }
    var idPhotoPath by remember { mutableStateOf<String?>(null) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                val saved = onCaptureIdPhoto(name.ifBlank { "Tamu" }, file)
                if (saved != null) {
                    idPhotoPath = saved
                    notice = null
                } else {
                    notice = "Foto gagal diproses. Coba ambil ulang dari kamera."
                }
            }
        } else {
            notice = "Pengambilan foto KTP dibatalkan."
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            runCatching {
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "ktp_tamu")
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                notice = "Kamera perangkat tidak dapat dibuka."
            }
        } else {
            notice = "Izin kamera diperlukan untuk memotret KTP/identitas tamu."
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
                text = "Tambah tamu masuk",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )

            OutlinedTextField(
                value = name,
                onValueChange = {
                    name = it
                    errorMsg = null
                },
                label = { Text("Nama lengkap tamu") },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("guest_name_input")
            )

            OutlinedTextField(
                value = origin,
                onValueChange = {
                    origin = it
                    errorMsg = null
                },
                label = { Text("Instansi / keperluan") },
                placeholder = { Text("Contoh: BPS Provinsi • Koordinasi") },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("guest_origin_input")
            )

            OutlinedTextField(
                value = badge,
                onValueChange = { badge = it },
                label = { Text("Nomor kartu tamu") },
                placeholder = { Text("Contoh: VP-15") },
                leadingIcon = { Icon(Icons.Rounded.Badge, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("guest_badge_input")
            )

            Text(
                text = "Foto KTP / identitas (kamera langsung)",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface
            )

            LocalPhotoPreview(
                photoPath = idPhotoPath,
                contentDescription = "Foto KTP atau identitas tamu",
                placeholderText = "Belum ada foto KTP / identitas",
                height = 140.dp
            )

            if (notice != null) {
                Text(text = notice!!, style = MaterialTheme.typography.bodySmall, color = statusColors.warningText)
            }

            PrimaryFlatButton(
                text = if (idPhotoPath.isNullOrBlank()) "Ambil foto KTP" else "Ambil ulang foto KTP",
                onClick = {
                    val hasCam = ContextCompat.checkSelfPermission(
                        context,
                        Manifest.permission.CAMERA
                    ) == PackageManager.PERMISSION_GRANTED
                    if (hasCam) {
                        runCatching {
                            val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "ktp_tamu")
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
                modifier = Modifier.testTag("guest_camera_ktp_button")
            )

            if (isSubmitting || uploadStatusText != null) {
                FlatCard {
                    Text(
                        text = uploadStatusText ?: "Mengunggah foto KTP tamu...",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    com.example.ui.components.FlatProgressBar(
                        progress = uploadProgress ?: 0.15f,
                        indicatorColor = MaterialTheme.colorScheme.primary
                    )
                }
            }

            if (errorMsg != null) {
                Text(
                    text = errorMsg!!,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            PrimaryFlatButton(
                text = if (isSubmitting) "Mengunggah & menyimpan..." else "Simpan ke logbook",
                onClick = {
                    if (name.isBlank() || origin.isBlank()) {
                        errorMsg = "Nama tamu dan instansi/keperluan wajib diisi."
                    } else {
                        scope.launch {
                            isSubmitting = true
                            errorMsg = null
                            val res = onSubmit(name, origin, badge.ifBlank { "TAMU" }, idPhotoPath)
                            isSubmitting = false
                            if (res.isFailure) {
                                errorMsg = res.exceptionOrNull()?.message
                                    ?: "Gagal menyimpan tamu. Silakan coba lagi."
                            }
                        }
                    }
                },
                enabled = !isSubmitting,
                leadingIcon = Icons.Rounded.CheckCircle,
                modifier = Modifier.testTag("guest_submit_button")
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GuestDetailSheet(
    guest: GuestLogEntry,
    onDismiss: () -> Unit
) {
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
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = guest.visitorName,
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "${guest.originAndPurpose} • Kartu ${guest.badgeNumber}",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = if (guest.checkOutTime != null) {
                    "Masuk ${guest.checkInTime} • Keluar ${guest.checkOutTime}"
                } else {
                    "Masuk ${guest.checkInTime} • Status: Di dalam"
                },
                style = MaterialTheme.typography.bodySmall.tabular(),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            LocalPhotoPreview(
                photoPath = guest.idCardPhotoPath,
                contentDescription = "Foto KTP ${guest.visitorName}",
                placeholderText = "Belum ada lampiran foto KTP",
                height = 180.dp
            )
        }
    }
}
