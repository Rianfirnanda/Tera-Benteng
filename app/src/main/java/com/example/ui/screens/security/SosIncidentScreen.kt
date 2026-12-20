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
import androidx.compose.foundation.lazy.items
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
import com.example.ui.components.SecondaryFlatButton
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
    onCaptureIncidentPhoto: suspend (title: String, sourceFile: File?, simulateOnly: Boolean) -> String,
    onSubmitIncident: (title: String, location: String, priority: IncidentPriority, description: String, photoPath: String?) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status

    val categories = listOf("Gangguan keamanan", "Kebakaran", "Pencurian", "Kerusakan fasilitas")
    var selectedCategory by remember { mutableStateOf(categories.first()) }
    var selectedPriority by remember { mutableStateOf(IncidentPriority.SOS) }
    var location by remember { mutableStateOf("Area parkir (PRK-002)") }
    var description by remember { mutableStateOf("") }
    var photoPath by remember { mutableStateOf<String?>(null) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                photoPath = onCaptureIncidentPhoto(selectedCategory, file, false)
                notice = null
            }
        } else {
            notice = "Kamera dibatalkan atau tidak tersedia di emulator."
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
                notice = "Kamera tidak dapat dibuka. Gunakan simulasi kamera."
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
                        text = "Prioritas tinggi dikirim ke supervisor dan danru (tersimpan di Room).",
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

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    PrimaryFlatButton(
                        text = "Ambil foto",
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
                                    notice = "Kamera tidak tersedia di emulator. Gunakan simulasi."
                                }
                            } else {
                                cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                            }
                        },
                        leadingIcon = Icons.Rounded.CameraAlt,
                        modifier = Modifier.weight(1f)
                    )
                    SecondaryFlatButton(
                        text = "Simulasi",
                        onClick = {
                            scope.launch {
                                photoPath = onCaptureIncidentPhoto(selectedCategory, null, true)
                                notice = null
                            }
                        },
                        borderColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.primary,
                        modifier = Modifier
                            .weight(0.6f)
                            .testTag("sos_sim_photo_button")
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                PrimaryFlatButton(
                    text = if (selectedPriority == IncidentPriority.SOS) "Kirim peringatan SOS" else "Simpan tiket insiden",
                    onClick = {
                        onSubmitIncident(
                            selectedCategory,
                            location.ifBlank { "Area BPS Bengkulu Tengah" },
                            selectedPriority,
                            description.ifBlank { "Laporan insiden dikirim dari pos Security." },
                            photoPath
                        )
                        description = ""
                        photoPath = null
                    },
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

        items(tickets, key = { it.id }) { ticket ->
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
                    when (ticket.priority) {
                        IncidentPriority.SOS -> StatusChip("SOS", Icons.Rounded.ReportProblem, StatusTone.DANGER)
                        IncidentPriority.HIGH -> StatusChip("Tinggi", Icons.Rounded.ReportProblem, StatusTone.WARNING)
                        IncidentPriority.LOW -> StatusChip(
                            if (ticket.isResolved) "Selesai" else "Rendah",
                            if (ticket.isResolved) Icons.Rounded.CheckCircle else Icons.Rounded.Schedule,
                            if (ticket.isResolved) StatusTone.SUCCESS else StatusTone.NEUTRAL
                        )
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
