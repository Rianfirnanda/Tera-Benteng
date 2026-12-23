package com.example.ui.screens.security

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ReportProblem
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.ui.components.FlatCard
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun SosIncidentScreen(
    tickets: List<IncidentTicket>,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onCaptureIncidentPhoto: suspend (title: String, sourceFile: File) -> String?,
    onSubmitIncident: suspend (title: String, location: String, priority: IncidentPriority, description: String, photoPath: String?) -> Result<Unit>,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status

    val categories = listOf("Gangguan keamanan", "Kebakaran", "Pencurian", "Kerusakan fasilitas")
    var selectedCategory by remember { mutableStateOf(categories.first()) }
    var selectedPriority by remember { mutableStateOf(IncidentPriority.SOS) }
    var location by remember { mutableStateOf("Gerbang utama") }
    var description by remember { mutableStateOf("") }
    var photoPath by remember { mutableStateOf<String?>(null) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var submitError by remember { mutableStateOf<String?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                val saved = onCaptureIncidentPhoto(selectedCategory, file)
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
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "insiden")
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                notice = "Kamera perangkat tidak dapat dibuka."
            }
        } else {
            notice = "Izin kamera diperlukan untuk melampirkan foto bukti."
        }
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = "Kembali"
                    )
                }
                Column {
                    Text(
                        text = "Lapor insiden (SOS)",
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Terkirim real-time ke Firestore tera-benteng.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        item {
            FlatCard {
                Text(
                    text = "Prioritas laporan",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    IncidentPriority.entries.forEach { priority ->
                        val selected = priority == selectedPriority
                        val activeBorder = if (priority == IncidentPriority.SOS) statusColors.sosRed else MaterialTheme.colorScheme.primary
                        val activeBg = if (priority == IncidentPriority.SOS) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer
                        val activeText = if (priority == IncidentPriority.SOS) statusColors.dangerText else MaterialTheme.colorScheme.primary

                        FilterChip(
                            selected = selected,
                            onClick = { selectedPriority = priority },
                            label = { Text(priority.label, style = MaterialTheme.typography.labelMedium) },
                            shape = CircleShape,
                            modifier = Modifier.heightIn(min = 48.dp),
                            border = BorderStroke(1.dp, if (selected) activeBorder else MaterialTheme.colorScheme.outline),
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = activeBg,
                                selectedLabelColor = activeText
                            )
                        )
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Text(
                    text = "Jenis insiden",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    categories.forEach { cat ->
                        val selected = cat == selectedCategory
                        FilterChip(
                            selected = selected,
                            onClick = { selectedCategory = cat },
                            label = { Text(cat, style = MaterialTheme.typography.labelMedium) },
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

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = location,
                    onValueChange = { location = it },
                    label = { Text("Lokasi kejadian") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Kronologi singkat") },
                    placeholder = { Text("Jelaskan kejadian yang ditemukan di lapangan") },
                    minLines = 2,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = "Lampiran foto (kamera langsung)",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                LocalPhotoPreview(
                    photoPath = photoPath,
                    contentDescription = "Foto bukti laporan insiden",
                    placeholderText = "Belum ada foto bukti insiden",
                    height = 150.dp
                )

                if (notice != null) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(text = notice!!, style = MaterialTheme.typography.bodySmall, color = statusColors.warningText)
                }

                Spacer(modifier = Modifier.height(8.dp))

                PrimaryFlatButton(
                    text = if (photoPath.isNullOrBlank()) "Ambil foto bukti" else "Ambil ulang foto bukti",
                    onClick = {
                        val hasCam = ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.CAMERA
                        ) == PackageManager.PERMISSION_GRANTED
                        if (hasCam) {
                            runCatching {
                                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "insiden")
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
                    modifier = Modifier.testTag("sos_camera_photo_button")
                )

                Spacer(modifier = Modifier.height(14.dp))

                if (isSubmitting || uploadStatusText != null) {
                    Text(
                        text = uploadStatusText ?: "Mengunggah foto bukti insiden...",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    com.example.ui.components.FlatProgressBar(
                        progress = uploadProgress ?: 0.15f,
                        indicatorColor = MaterialTheme.colorScheme.primary
                    )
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
                        selectedPriority == IncidentPriority.SOS -> "Kirim peringatan SOS"
                        else -> "Kirim tiket insiden"
                    },
                    onClick = {
                        scope.launch {
                            isSubmitting = true
                            submitError = null
                            val res = onSubmitIncident(
                                selectedCategory,
                                location.ifBlank { "Area BPS Bengkulu Tengah" },
                                selectedPriority,
                                description.ifBlank { "Laporan insiden dikirim dari pos Security." },
                                photoPath
                            )
                            isSubmitting = false
                            if (res.isSuccess) {
                                description = ""
                                photoPath = null
                            } else {
                                submitError = res.exceptionOrNull()?.message
                                    ?: "Gagal mengirim laporan insiden. Coba lagi."
                            }
                        }
                    },
                    enabled = !isSubmitting,
                    leadingIcon = Icons.Rounded.ReportProblem,
                    containerColor = if (selectedPriority == IncidentPriority.SOS) statusColors.sosRed else MaterialTheme.colorScheme.primary,
                    contentColor = if (selectedPriority == IncidentPriority.SOS) statusColors.onSosRed else MaterialTheme.colorScheme.onPrimary,
                    modifier = Modifier.testTag("sos_confirm_send_button")
                )
            }
        }

        item {
            SectionHeader(title = "Daftar tiket insiden (${tickets.size})")
        }

        if (tickets.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada tiket insiden tercatat.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            itemsIndexed(
                items = tickets,
                key = { index, item -> "${item.id.ifBlank { "ticket" }}_$index" }
            ) { _, ticket ->
                FlatCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = ticket.title,
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "${ticket.location} • ${ticket.reportedAt}",
                                style = MaterialTheme.typography.bodySmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (ticket.isResolved) {
                            StatusChip("Selesai", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                        } else when (ticket.priority) {
                            IncidentPriority.SOS -> StatusChip("SOS", Icons.Rounded.ReportProblem, StatusTone.DANGER)
                            IncidentPriority.HIGH -> StatusChip("Tinggi", Icons.Rounded.ReportProblem, StatusTone.WARNING)
                            IncidentPriority.LOW -> StatusChip("Rendah", Icons.Rounded.Schedule, StatusTone.NEUTRAL)
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = ticket.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (!ticket.photoPath.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        LocalPhotoPreview(
                            photoPath = ticket.photoPath,
                            contentDescription = "Foto bukti tiket ${ticket.title}",
                            height = 120.dp
                        )
                    }
                }
            }
        }
    }
}
