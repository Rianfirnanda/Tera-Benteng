package com.example.ui.screens.cleaning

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
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.VerificationStatus
import com.example.ui.components.FlatCard
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.MetricCell
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.VerificationStatusChip
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular

@Composable
fun ExecutionHistoryScreen(
    division: Division,
    logs: List<ExecutionLogItem>,
    modifier: Modifier = Modifier
) {
    val filtered = logs.filter { it.division == division }
    val approvedCount = filtered.count { it.verificationStatus == VerificationStatus.APPROVED }
    val pendingCount = filtered.count { it.verificationStatus == VerificationStatus.PENDING }
    val rejectedCount = filtered.count { it.verificationStatus == VerificationStatus.REJECTED }
    val statusColors = SipantauThemeTokens.status
    var selectedLog by remember { mutableStateOf<ExecutionLogItem?>(null) }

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
                    text = if (division == Division.CLEANING) "Riwayat pekerjaan" else "Riwayat patroli & tugas",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Tersinkron real-time dengan Dashboard Web Tera Benteng. Ketuk item untuk melihat detail dan foto bukti.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricCell(
                    value = approvedCount.toString(),
                    label = "Disetujui",
                    valueColor = statusColors.successText,
                    modifier = Modifier.weight(1f)
                )
                MetricCell(
                    value = pendingCount.toString(),
                    label = "Menunggu",
                    valueColor = statusColors.warningText,
                    modifier = Modifier.weight(1f)
                )
                MetricCell(
                    value = rejectedCount.toString(),
                    label = "Ditolak",
                    valueColor = statusColors.dangerText,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (filtered.isEmpty()) {
            item {
                FlatCard {
                    Text(
                        text = "Belum ada riwayat aktivitas untuk divisi ini.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            itemsIndexed(
                items = filtered,
                key = { index, item -> "${item.id.ifBlank { "log" }}_$index" }
            ) { _, log ->
                val hasPhoto = !log.beforePhotoPath.isNullOrBlank() || !log.afterPhotoPath.isNullOrBlank()
                FlatCard(onClick = { selectedLog = log }) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = log.locationName,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "${log.qrCode} • ${log.dateLabel} • ${log.timeLabel}",
                                style = MaterialTheme.typography.bodySmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        VerificationStatusChip(status = log.verificationStatus)
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    Text(
                        text = log.summary,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Spacer(modifier = Modifier.height(8.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Checklist: ${log.checklistDone}/${log.checklistTotal}",
                            style = MaterialTheme.typography.labelMedium.tabular().copy(fontWeight = FontWeight.Medium),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (hasPhoto) {
                            StatusChip(
                                label = "Bukti foto",
                                icon = Icons.Rounded.CameraAlt,
                                tone = StatusTone.PRIMARY
                            )
                        } else if (log.verifiedBy != null) {
                            Text(
                                text = "Audit: ${log.verifiedBy}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    if (!log.rejectionReason.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    MaterialTheme.colorScheme.errorContainer,
                                    RoundedCornerShape(8.dp)
                                )
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.ErrorOutline,
                                contentDescription = null,
                                tint = statusColors.dangerText
                            )
                            Text(
                                text = "Alasan penolakan: ${log.rejectionReason}",
                                style = MaterialTheme.typography.bodySmall,
                                color = statusColors.dangerText
                            )
                        }
                    }
                }
            }
        }
    }

    selectedLog?.let { log ->
        LogDetailSheet(log = log, onDismiss = { selectedLog = null })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LogDetailSheet(
    log: ExecutionLogItem,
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
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = log.locationName,
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "${log.qrCode} • ${log.dateLabel} • ${log.timeLabel}",
                        style = MaterialTheme.typography.bodySmall.tabular(),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                VerificationStatusChip(status = log.verificationStatus)
            }

            if (!log.gpsLabel.isNullOrBlank()) {
                Text(
                    text = "Koordinat GPS: ${log.gpsLabel}",
                    style = MaterialTheme.typography.bodySmall.tabular(),
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Text(
                text = log.summary,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            if (!log.beforePhotoPath.isNullOrBlank()) {
                Text(
                    text = "Foto Sebelum (ber-watermark)",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold)
                )
                LocalPhotoPreview(
                    photoPath = log.beforePhotoPath,
                    contentDescription = "Foto bukti sebelum pembersihan",
                    height = 200.dp
                )
            }

            if (!log.afterPhotoPath.isNullOrBlank()) {
                Text(
                    text = "Foto Sesudah (ber-watermark)",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold)
                )
                LocalPhotoPreview(
                    photoPath = log.afterPhotoPath,
                    contentDescription = "Foto bukti sesudah pembersihan",
                    height = 200.dp
                )
            }

            if (log.beforePhotoPath.isNullOrBlank() && log.afterPhotoPath.isNullOrBlank()) {
                LocalPhotoPreview(
                    photoPath = null,
                    contentDescription = "Belum ada foto bukti tersimpan",
                    placeholderText = "Belum ada foto bukti tersimpan untuk log ini",
                    height = 140.dp
                )
            }
        }
    }
}
