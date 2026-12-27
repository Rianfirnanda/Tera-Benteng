package com.example.ui.screens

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
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = top, bottom = 32.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content
    )
}

/** Bidang biru di bagian atas Beranda, melewati jarak tepi [Page]. */
@Composable
fun HomeHeader(
    name: String,
    unread: Int,
    onOpenNotifications: () -> Unit,
    subtitle: String? = null,
    content: @Composable () -> Unit
) {
    val contextLine = listOfNotNull(
        name.trim().takeIf { it.isNotEmpty() },
        subtitle?.trim()?.takeIf { it.isNotEmpty() }
    ).joinToString(" · ")
    CompositionLocalProvider(LocalContentColor provides Color.White) {
        Column(
            Modifier.layout { measurable, constraints ->
                val edge = 16.dp.roundToPx()
                val placeable = measurable.measure(constraints.offset(horizontal = edge * 2))
                layout(constraints.maxWidth, placeable.height) { placeable.place(-edge, 0) }
            }
        ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .background(SipantauThemeTokens.status.brand)
                    .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Row {
                    Column(Modifier.weight(1f).padding(top = 8.dp)) {
                        Text(WorkTime.longDate(), style = MaterialTheme.typography.titleLarge)
                        if (contextLine.isNotEmpty()) {
                            Text(
                                contextLine,
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.82f)
                            )
                        }
                    }
                    NotificationBell(unread, onOpenNotifications)
                }
                content()
            }
            BpsTricolorBar()
        }
    }
}

/** Keterangan kecil dengan nilai besar di bawahnya, untuk [HomeHeader]. */
@Composable
fun HeaderFigure(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.80f))
        Text(value, style = MaterialTheme.typography.displaySmall)
    }
}
