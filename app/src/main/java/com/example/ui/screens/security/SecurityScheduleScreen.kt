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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.data.ShiftScheduleItem
import com.example.data.UserProfile
import com.example.ui.components.FlatCard
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular

@Composable
fun SecurityScheduleScreen(
    user: UserProfile,
    shifts: List<ShiftScheduleItem>,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status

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
                        text = "Jadwal shift",
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "${user.name} • ${user.nip}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        items(shifts, key = { "${it.dayLabel}_${it.dateLabel}" }) { item ->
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

                    when {
                        item.isToday -> StatusChip("Hari ini", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                        isOff -> StatusChip("Libur", Icons.Rounded.Schedule, StatusTone.NEUTRAL)
                        else -> StatusChip("Terjadwal", Icons.Rounded.Schedule, StatusTone.PRIMARY)
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Jam tugas: ${item.timeRange}",
                    style = MaterialTheme.typography.labelMedium.tabular(),
                    color = if (item.isToday) statusColors.successText else MaterialTheme.colorScheme.onSurface
                )
            }
        }
    }
}
