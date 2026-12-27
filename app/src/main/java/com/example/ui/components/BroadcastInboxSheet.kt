package com.example.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.BroadcastNotification

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BroadcastInboxSheet(
    notifications: List<BroadcastNotification>,
    notificationsEnabled: Boolean = true,
    onOpenNotificationSettings: () -> Unit = {},
    onDismiss: () -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        LazyColumn(
            modifier = Modifier.navigationBarsPadding(),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item { Text("Pengumuman", style = MaterialTheme.typography.headlineMedium) }
            if (!notificationsEnabled) {
                item {
                    SecondaryFlatButton(
                        text = "Nyalakan notifikasi",
                        onClick = onOpenNotificationSettings,
                        modifier = Modifier.testTag("enable_notifications_button")
                    )
                }
            }
            if (notifications.isEmpty()) item { EmptyText("Belum ada pengumuman") }
            itemsIndexed(notifications, key = { i, n -> "${n.id}_$i" }) { _, n ->
                FlatCard {
                    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        if (n.isUrgent) StatusChip("Penting", Icons.Rounded.ErrorOutline, StatusTone.DANGER, Modifier.padding(bottom = 4.dp))
                        Text(n.title, style = MaterialTheme.typography.titleMedium)
                        Text(n.body, style = MaterialTheme.typography.bodyMedium)
                        Text(
                            "${n.senderName}, ${n.sentAtLabel}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
