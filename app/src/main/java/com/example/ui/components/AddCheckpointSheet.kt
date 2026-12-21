package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.QrCode2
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.Division
import com.example.data.ProofMode
import com.example.data.SopStandards
import com.example.data.TaskFrequency

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddCheckpointSheet(
    division: Division,
    suggestedOrder: Int,
    onSubmit: (
        qrCode: String,
        title: String,
        area: String,
        frequency: TaskFrequency,
        scheduleWindow: String,
        proofMode: ProofMode,
        routeOrder: Int,
        checklistItems: List<String>
    ) -> Unit,
    onDismiss: () -> Unit
) {
    var qrCode by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var area by remember { mutableStateOf("") }
    var scheduleWindow by remember {
        mutableStateOf(if (division == Division.SECURITY) "Ronde 2 jam" else "07.00 - 15.00 WIB")
    }
    var frequency by remember {
        mutableStateOf(if (division == Division.SECURITY) TaskFrequency.PATROL_2H else TaskFrequency.DAILY)
    }
    var proofMode by remember { mutableStateOf(ProofMode.AFTER_ONLY) }
    var checklistRaw by remember {
        mutableStateOf(
            if (division == Division.SECURITY) {
                "Pintu & gembok terkunci\nLampu penerangan menyala\nArea bebas benda mencurigakan"
            } else {
                "Sapu dan pel lantai\nBersihkan meja & kaca\nKosongkan tempat sampah"
            }
        )
    }
    var errorText by remember { mutableStateOf<String?>(null) }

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
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = if (division == Division.SECURITY) "Tambah titik patroli QR" else "Tambah titik QR ruangan",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "Tersimpan langsung ke koleksi checkpoints di Firestore tera-benteng.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            // Preset Template SOP (sinkron dengan Web Dashboard SOP 5.1 & 5.2)
            val sopPresets = remember(division) {
                SopStandards.qrPresets.filter { it.division == division }
            }
            Text(
                text = "Preset Template SOP (${if (division == Division.SECURITY) "Security" else "Cleaning"})",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                sopPresets.forEach { preset ->
                    FilterChip(
                        selected = scheduleWindow == preset.scheduleWindow && frequency == preset.frequency,
                        onClick = {
                            frequency = preset.frequency
                            scheduleWindow = preset.scheduleWindow
                            proofMode = preset.proofMode
                            checklistRaw = preset.checklistItems.joinToString("\n")
                        },
                        label = { Text(preset.label, style = MaterialTheme.typography.labelMedium) },
                        shape = CircleShape,
                        modifier = Modifier.heightIn(min = 42.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.primary
                        )
                    )
                }
            }

            OutlinedTextField(
                value = qrCode,
                onValueChange = {
                    qrCode = it
                    errorText = null
                },
                label = { Text("Kode QR") },
                placeholder = { Text(if (division == Division.SECURITY) "Contoh: SEC-001" else "Contoh: CS-L1-LOBBY") },
                leadingIcon = { Icon(Icons.Rounded.QrCode2, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("checkpoint_qr_input")
            )

            OutlinedTextField(
                value = title,
                onValueChange = {
                    title = it
                    errorText = null
                },
                label = { Text("Nama titik / ruangan") },
                placeholder = { Text(if (division == Division.SECURITY) "Contoh: Gerbang utama" else "Contoh: Lobby utama") },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("checkpoint_title_input")
            )

            OutlinedTextField(
                value = area,
                onValueChange = {
                    area = it
                    errorText = null
                },
                label = { Text("Area / lantai") },
                placeholder = { Text("Contoh: Lantai 1 Gedung Utama") },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier.fillMaxWidth()
            )

            OutlinedTextField(
                value = scheduleWindow,
                onValueChange = { scheduleWindow = it },
                label = { Text("Jadwal pelaksanaan") },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Text(
                text = "Frekuensi",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TaskFrequency.entries.forEach { freq ->
                    val selected = freq == frequency
                    FilterChip(
                        selected = selected,
                        onClick = { frequency = freq },
                        label = { Text(freq.label, style = MaterialTheme.typography.labelMedium) },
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

            if (division == Division.CLEANING) {
                Text(
                    text = "Mode bukti foto default",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ProofMode.entries.forEach { mode ->
                        val selected = mode == proofMode
                        FilterChip(
                            selected = selected,
                            onClick = { proofMode = mode },
                            label = {
                                Text(
                                    if (mode == ProofMode.AFTER_ONLY) "Sesudah (rutin)" else "Sebelum & sesudah",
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

            OutlinedTextField(
                value = checklistRaw,
                onValueChange = { checklistRaw = it },
                label = { Text("Item checklist SOP (1 item per baris)") },
                minLines = 3,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                    focusedBorderColor = MaterialTheme.colorScheme.primary
                ),
                modifier = Modifier.fillMaxWidth()
            )

            if (!errorText.isNullOrBlank()) {
                Text(
                    text = errorText!!,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            PrimaryFlatButton(
                text = "Simpan titik QR",
                leadingIcon = Icons.Rounded.Add,
                onClick = {
                    val items = checklistRaw.lines().map { it.trim() }.filter { it.isNotBlank() }
                    if (qrCode.trim().length < 2 || title.trim().length < 2 || area.trim().length < 2) {
                        errorText = "Kode QR, nama titik, dan area wajib diisi."
                    } else if (items.isEmpty()) {
                        errorText = "Tambahkan minimal 1 item checklist."
                    } else {
                        onSubmit(
                            qrCode,
                            title,
                            area,
                            frequency,
                            scheduleWindow,
                            proofMode,
                            suggestedOrder,
                            items
                        )
                    }
                },
                modifier = Modifier.testTag("checkpoint_submit_button")
            )
        }
    }
}
