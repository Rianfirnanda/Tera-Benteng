package com.example.ui.screens.security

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.Division
import com.example.data.ShiftScheduleItem
import com.example.data.SopStandards
import com.example.data.UserProfile
import com.example.ui.components.BpsInstitutionalHeader
import com.example.ui.components.CardSectionBanner
import com.example.ui.components.FlatCard
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SecurityScheduleScreen(
    user: UserProfile,
    shifts: List<ShiftScheduleItem>,
    onAddShift: (dayLabel: String, dateLabel: String, timeRange: String, shiftName: String) -> Unit,
    onDeleteShift: (scheduleId: String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    var showAddSheet by remember { mutableStateOf(false) }
    var showSopGuide by remember { mutableStateOf(false) }
    val sopSteps = if (user.division == Division.SECURITY) SopStandards.securitySteps else SopStandards.cleaningSteps

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        BpsInstitutionalHeader(onBack = onBack)

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Jadwal Shift & Panduan SOP",
                            style = MaterialTheme.typography.headlineSmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "${user.name} • ${user.nip}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(
                        onClick = { showAddSheet = true },
                        modifier = Modifier.testTag("schedule_add_button")
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Add,
                            contentDescription = "Tambah jadwal shift",
                            tint = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }

            // Panel Panduan SOP Shift (SOP 5.1 / 5.2)
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    CardSectionBanner(
                        title = if (user.division == Division.SECURITY) "Panduan SOP Shift (5.2 Security)" else "Panduan SOP Shift (5.1 Cleaning)",
                        trailing = if (showSopGuide) "Tutup ▲" else "Lihat ▼",
                        icon = Icons.Rounded.Info,
                        onTrailingClick = { showSopGuide = !showSopGuide }
                    )
                    if (showSopGuide) {
                        sopSteps.forEachIndexed { idx, step ->
                            Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                                Text(
                                    text = "${step.no}. ${step.tahapan}",
                                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = step.waktu,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = step.prosedur,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (idx < sopSteps.lastIndex) {
                                HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                            }
                        }
                    }
                }
            }

        if (shifts.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada jadwal shift tercatat di Firestore.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Tambahkan jadwal shift Anda agar sinkron dengan Web Dashboard.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    PrimaryFlatButton(
                        text = "Tambah jadwal shift",
                        leadingIcon = Icons.Rounded.Add,
                        onClick = { showAddSheet = true }
                    )
                }
            }
        } else {
            items(shifts, key = { it.id.ifBlank { "${it.dayLabel}_${it.dateLabel}" } }) { item ->
                val isOff = item.timeRange.equals("Libur", ignoreCase = true)
                FlatCard(
                    containerColor = if (item.isToday) statusColors.successContainer else MaterialTheme.colorScheme.surface,
                    borderColor = if (item.isToday) statusColors.success.copy(alpha = 0.45f) else MaterialTheme.colorScheme.outline
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CalendarMonth,
                                contentDescription = null,
                                tint = if (item.isToday) statusColors.successText else MaterialTheme.colorScheme.primary
                            )
                            Column {
                                Text(
                                    text = "${item.dayLabel} • ${item.dateLabel}",
                                    style = MaterialTheme.typography.titleSmall.tabular(),
                                    color = if (item.isToday) statusColors.successText else MaterialTheme.colorScheme.onSurface
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = item.shiftName,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (item.isToday) statusColors.successText.copy(alpha = 0.85f) else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            when {
                                item.isToday -> StatusChip("Hari ini", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                                isOff -> StatusChip("Libur", Icons.Rounded.Schedule, StatusTone.NEUTRAL)
                                else -> StatusChip("Terjadwal", Icons.Rounded.Schedule, StatusTone.PRIMARY)
                            }
                            if (item.id.isNotBlank()) {
                                IconButton(onClick = { onDeleteShift(item.id) }) {
                                    Icon(
                                        imageVector = Icons.Rounded.DeleteOutline,
                                        contentDescription = "Hapus jadwal ${item.dateLabel}",
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Jam tugas: ${item.timeRange}",
                        style = MaterialTheme.typography.labelMedium.tabular(),
                        color = if (item.isToday) statusColors.successText else MaterialTheme.colorScheme.onSurface
                    )
                    if (!isOff) {
                        val reminder = SopStandards.shiftReminder(user.division, item.shiftName, item.timeRange)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "${reminder.apelLabel} • ${reminder.targetLabel}",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (item.isToday) statusColors.successText.copy(alpha = 0.85f) else MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }
        }
        }
    }

    if (showAddSheet) {
        var dayLabel by remember { mutableStateOf("Senin") }
        var dateLabel by remember { mutableStateOf("") }
        var shiftName by remember { mutableStateOf("Shift Pagi") }
        var timeRange by remember { mutableStateOf("07.00 - 15.00 WIB") }
        var err by remember { mutableStateOf<String?>(null) }

        ModalBottomSheet(
            onDismissRequest = { showAddSheet = false },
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
                Text("Tambah jadwal shift", style = MaterialTheme.typography.headlineSmall)
                OutlinedTextField(
                    value = dayLabel,
                    onValueChange = { dayLabel = it },
                    label = { Text("Hari") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = dateLabel,
                    onValueChange = {
                        dateLabel = it
                        err = null
                    },
                    label = { Text("Tanggal (contoh: 20 Des 2026)") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = shiftName,
                    onValueChange = { shiftName = it },
                    label = { Text("Nama shift") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = timeRange,
                    onValueChange = { timeRange = it },
                    label = { Text("Jam tugas / Libur") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                if (err != null) {
                    Text(err!!, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                }
                PrimaryFlatButton(
                    text = "Simpan jadwal",
                    onClick = {
                        if (dateLabel.trim().length < 2) {
                            err = "Tanggal wajib diisi."
                        } else {
                            onAddShift(dayLabel, dateLabel, timeRange, shiftName)
                            showAddSheet = false
                        }
                    }
                )
            }
        }
    }
}
