package com.example.ui.screens

import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Warning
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.IncidentTicket
import com.example.data.WorkTime
import com.example.push.Sos
import com.example.ui.components.FortLoader
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.launch

/** Hasil pengiriman SOS. [Waiting]: tersimpan di HP tetapi belum sampai karena tidak ada internet. */
sealed interface SosResult {
    data class Sent(val id: String) : SosResult
    data class Waiting(val id: String) : SosResult
    data class Failed(val message: String) : SosResult
}

private const val HOLD_MILLIS = 1_000

/** Tombol merah besar yang harus ditahan satu detik, supaya tidak terkirim karena tersentuh. */
@Composable
fun SosHoldButton(enabled: Boolean, onSend: () -> Unit, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val haptic = LocalHapticFeedback.current
    val fill = remember { Animatable(0f) }
    val send by rememberUpdatedState(onSend)
    val red = SipantauThemeTokens.status.sosRed
    Box(
        modifier.size(196.dp).testTag("sos_hold")
            .semantics { contentDescription = "Kirim SOS, tahan satu detik"; onClick("Kirim SOS") { if (enabled) send(); enabled } }
            .pointerInput(enabled) {
                if (!enabled) return@pointerInput
                detectTapGestures(onPress = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    val job = scope.launch {
                        fill.animateTo(1f, tween(HOLD_MILLIS, easing = LinearEasing))
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        send()
                    }
                    tryAwaitRelease()
                    if (fill.value < 1f) { job.cancel(); scope.launch { fill.animateTo(0f, tween(180)) } }
                })
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val w = 10.dp.toPx()
            val box = Size(size.width - w, size.height - w)
            drawArc(red.copy(alpha = 0.18f), 0f, 360f, false, Offset(w / 2, w / 2), box, style = Stroke(w))
            drawArc(red, -90f, 360f * fill.value, false, Offset(w / 2, w / 2), box, style = Stroke(w, cap = StrokeCap.Round))
        }
        Box(Modifier.size(160.dp).graphicsLayer { val s = 1f - 0.05f * fill.value; scaleX = s; scaleY = s }.background(red, CircleShape), contentAlignment = Alignment.Center) {
            Text("SOS", style = MaterialTheme.typography.displayMedium, color = Color.White)
        }
    }
}

/** Lembar SOS petugas: tahan, terkirim, lalu melihat siapa yang menangani. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SosSheet(tickets: List<IncidentTicket>, onSend: suspend () -> SosResult, onDismiss: () -> Unit) {
    val scope = rememberCoroutineScope()
    var sending by remember { mutableStateOf(false) }
    var sentId by rememberSaveable { mutableStateOf<String?>(null) }
    var waiting by rememberSaveable { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    ModalBottomSheet(onDismissRequest = { if (!sending) onDismiss() }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = MaterialTheme.colorScheme.surface) {
        Column(
            Modifier.fillMaxWidth().navigationBarsPadding().padding(start = 24.dp, end = 24.dp, bottom = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            val ticket = tickets.firstOrNull { it.id == sentId }
            when {
                sentId != null -> {
                    val handler = ticket?.handler
                    Icon(
                        if (waiting) Icons.Rounded.Warning else Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(72.dp),
                        tint = if (waiting) SipantauThemeTokens.status.warningText else SipantauThemeTokens.status.success
                    )
                    Text(if (waiting) "Belum terkirim" else "SOS terkirim", style = MaterialTheme.typography.headlineMedium)
                    Text(
                        when {
                            waiting -> "Tidak ada internet. SOS dikirim sendiri begitu ada sinyal. Hubungi pengawas langsung sekarang."
                            handler != null -> "$handler sedang menangani."
                            else -> "Alarm sedang berbunyi di HP pengawas."
                        },
                        Modifier.testTag("sos_status"), style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center
                    )
                    PrimaryFlatButton("Tutup", onDismiss)
                }
                sending -> {
                    Box(Modifier.size(196.dp), contentAlignment = Alignment.Center) { FortLoader(size = 96.dp, color = SipantauThemeTokens.status.sosRed) }
                    Text("Mengirim SOS", style = MaterialTheme.typography.titleLarge)
                }
                else -> {
                    Text("Tahan tombol untuk meminta bantuan", style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
                    SosHoldButton(enabled = true, onSend = {
                        if (!sending) scope.launch {
                            sending = true
                            error = null
                            when (val r = onSend()) {
                                is SosResult.Sent -> { waiting = false; sentId = r.id }
                                is SosResult.Waiting -> { waiting = true; sentId = r.id }
                                is SosResult.Failed -> error = r.message
                            }
                            sending = false
                        }
                    })
                    error?.let { Text(it, color = SipantauThemeTokens.status.dangerText, textAlign = TextAlign.Center) }
                    Text("Nama dan lokasi Anda ikut terkirim.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

/** Layar penuh di HP pengawas selama alarm berbunyi. */
@Composable
fun SosAlertScreen(sos: Sos, busy: Boolean, error: String?, onHandle: () -> Unit, onSilence: () -> Unit) {
    val beat by rememberInfiniteTransition(label = "sos").animateFloat(1f, 1.14f, infiniteRepeatable(tween(520), RepeatMode.Reverse), label = "denyut")
    Column(
        Modifier.fillMaxSize().background(SipantauThemeTokens.status.sosRed).safeDrawingPadding().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Tombolnya selalu terlihat; di layar kecil keterangannya yang bisa digulir.
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterVertically)
        ) {
        Box(Modifier.padding(16.dp).size(120.dp).graphicsLayer { scaleX = beat; scaleY = beat }.background(Color.White, CircleShape), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.Warning, contentDescription = null, tint = SipantauThemeTokens.status.sosRed, modifier = Modifier.size(78.dp))
        }
        Text(if (sos.isTest) "Tes alarm SOS" else "SOS darurat", style = MaterialTheme.typography.displaySmall, color = Color.White, textAlign = TextAlign.Center)
        if (sos.reporter.isNotBlank()) Text(sos.reporter, style = MaterialTheme.typography.headlineMedium, color = Color.White, textAlign = TextAlign.Center)
        Text(listOf(sos.title, sos.place).filter { it.isNotBlank() }.joinToString("\n"), style = MaterialTheme.typography.titleMedium, color = Color.White, textAlign = TextAlign.Center)
        if (sos.at > 0) Text(WorkTime.timeLabel(sos.at), style = MaterialTheme.typography.titleMedium, color = Color.White)
        }
        error?.let { Text(it, style = MaterialTheme.typography.bodyLarge, color = Color.White, textAlign = TextAlign.Center) }
        PrimaryFlatButton(
            if (sos.isTest) "Selesai" else if (busy) "Mencatat..." else "Saya tangani", onHandle, Modifier.testTag("sos_handle"), enabled = !busy,
            containerColor = Color.White, contentColor = SipantauThemeTokens.status.sosRed
        )
        if (!sos.isTest) SecondaryFlatButton("Matikan alarm", onSilence, Modifier.testTag("sos_silence"))
    }
}
