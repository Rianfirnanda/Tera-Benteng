package com.example.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.theme.SipantauThemeTokens
import com.example.utils.CrashReportStore

/**
 * Menampilkan ringkasan error terakhir hanya jika aplikasi pernah mengalami force close,
 * sehingga pengguna dapat langsung menyalin detail error untuk dikirim ke pengembang.
 */
@Composable
fun LastCrashDiagnosticCard(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val statusColors = SipantauThemeTokens.status
    var report by remember { mutableStateOf(CrashReportStore.getLastReport(context)) }
    var copied by remember { mutableStateOf(false) }

    val currentReport = report ?: return

    FlatCard(
        borderColor = MaterialTheme.colorScheme.error.copy(alpha = 0.45f),
        modifier = modifier.testTag("last_crash_card")
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.BugReport,
                    contentDescription = null,
                    tint = statusColors.dangerText
                )
                Text(
                    text = "Aplikasi sempat berhenti",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                    color = statusColors.dangerText
                )
            }
            Text(
                text = "Kirim laporan ini ke Manajer supaya bisa diperbaiki.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 6,
                overflow = TextOverflow.Ellipsis
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                SecondaryFlatButton(
                    text = if (copied) "Tersalin" else "Salin laporan",
                    leadingIcon = Icons.Rounded.ContentCopy,
                    onClick = {
                        clipboard.setText(AnnotatedString(currentReport))
                        copied = true
                    },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("last_crash_copy_button")
                )
                TextButton(
                    onClick = {
                        CrashReportStore.clear(context)
                        report = null
                    },
                    modifier = Modifier.testTag("last_crash_clear_button")
                ) {
                    Text(
                        text = "Hapus",
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
