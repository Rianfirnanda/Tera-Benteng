package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.ui.Alignment
import com.example.ui.components.fortBackdrop
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import com.example.data.WorkTime
import com.example.ui.components.BpsTricolorBar
import com.example.ui.components.NotificationBell
import com.example.ui.theme.SipantauThemeTokens

/** Kerangka layar yang bisa digulir, jarak seragam di semua layar. */
@Composable
fun Page(top: Dp = 8.dp, content: LazyListScope.() -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = top, bottom = 48.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content
    )
}

/**
 * Kepala Beranda: bidang biru berhias denah benteng, dengan kartu putih yang menumpang di tepinya.
 * Isi kartunya adalah hal pertama yang perlu dilihat pengguna.
 */
@Composable
fun HomeHeader(
    name: String,
    unread: Int,
    onOpenNotifications: () -> Unit,
    subtitle: String? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val brand = SipantauThemeTokens.status.brand
    val overlap = 56.dp
    Box(
        Modifier.layout { measurable, constraints ->
            val edge = 16.dp.roundToPx()
            val placeable = measurable.measure(constraints.offset(horizontal = edge * 2))
            layout(constraints.maxWidth, placeable.height) { placeable.place(-edge, 0) }
        }
    ) {
        Box(Modifier.matchParentSize().padding(bottom = overlap).background(brand).fortBackdrop())
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            CompositionLocalProvider(LocalContentColor provides Color.White) {
                Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(WorkTime.longDate(), style = MaterialTheme.typography.headlineMedium)
                        Text(
                            listOfNotNull(name.trim(), subtitle?.trim()).filter { it.isNotEmpty() }.joinToString(", "),
                            style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.85f)
                        )
                    }
                    NotificationBell(unread, onOpenNotifications)
                }
            }
            Surface(
                Modifier.fillMaxWidth(), shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column {
                    BpsTricolorBar()
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp), content = content)
                }
            }
        }
    }
}

/** Keterangan kecil dengan nilai besar di bawahnya, untuk [HomeHeader]. */
@Composable
fun HeaderFigure(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.displaySmall)
    }
}
