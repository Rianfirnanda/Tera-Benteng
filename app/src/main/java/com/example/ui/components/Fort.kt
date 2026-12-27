package com.example.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.theme.SipantauThemeTokens

/** Satu pojok diputar empat kali menjadi denah benteng utuh; bentuknya sama dengan tema Tera di web. */
private fun fort(vararg corner: Pair<Float, Float>): Path = Path().apply {
    repeat(4) { turn ->
        corner.forEach { (x, y) ->
            val (px, py) = when (turn) {
                0 -> x to y
                1 -> -y to x
                2 -> -x to -y
                else -> y to -x
            }
            if (isEmpty) moveTo(px, py) else lineTo(px, py)
        }
    }
    close()
}

private val FortPath = fort(30f to -56f, 40f to -78f, 100f to -100f, 78f to -40f, 56f to -30f)
private val SealPath = fort(22f to -70f, 34f to -82f, 88f to -88f, 82f to -34f, 70f to -22f)
private val TickPath = Path().apply { moveTo(-34f, 2f); lineTo(-10f, 26f); lineTo(36f, -24f) }
private val Gold = Color(0xFFF5B52E)

/** Menggambar dalam satuan denah: pusat di [center], pojok terjauh berjarak 100 x [scale]. */
private inline fun DrawScope.plan(center: Offset, scale: Float, draw: DrawScope.() -> Unit) =
    withTransform({
        translate(center.x, center.y)
        scale(scale, scale, Offset.Zero)
    }) { draw() }

/** Garis denah benteng di sisi kanan bidang biru. Hanya hiasan, jadi dibuat samar. */
fun Modifier.fortBackdrop(color: Color = Color.White.copy(alpha = 0.08f)): Modifier = clipToBounds().drawBehind {
    val center = Offset(size.width * 0.94f, size.height * 0.46f)
    val unit = 1.15.dp.toPx()
    listOf(0.5f, 1f, 1.32f, 1.72f).forEach { ring ->
        plan(center, unit * ring) { drawPath(FortPath, color, style = Stroke(1.2f / ring, join = StrokeJoin.Miter)) }
    }
}

private fun DrawScope.part(path: Path, from: Float, to: Float, color: Color, width: Float) {
    if (to <= from) return
    val measure = PathMeasure().apply { setPath(path, false) }
    val length = measure.length
    fun add(a: Float, b: Float) {
        val piece = Path()
        measure.getSegment(a * length, b * length, piece, true)
        drawPath(piece, color, style = Stroke(width, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
    // Potongan yang melewati titik awal digambar dua kali supaya tetap menyambung.
    if (to <= 1f) add(from, to) else { add(from, 1f); add(0f, to - 1f) }
}

/** Tanda memuat: satu garis berjalan mengelilingi denah benteng. */
@Composable
fun FortLoader(modifier: Modifier = Modifier, size: Dp = 56.dp, color: Color = MaterialTheme.colorScheme.primary) {
    val turn by rememberInfiniteTransition(label = "memuat").animateFloat(
        0f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "putaran"
    )
    Canvas(modifier.size(size).semantics { contentDescription = "Memuat" }) {
        plan(center, this.size.minDimension / 224f) {
            drawPath(FortPath, color.copy(alpha = 0.18f), style = Stroke(9f, join = StrokeJoin.Round))
            part(FortPath, turn, turn + 0.28f, color, 10f)
        }
    }
}

/** Pengisi layar selama daftar dimuat. */
@Composable
fun LoadingBlock() {
    Box(Modifier.fillMaxWidth().padding(vertical = 56.dp), contentAlignment = Alignment.Center) { FortLoader() }
}

/**
 * Layar biru bercap benteng. [draw] 0..1 menggambar tembok, [stamp] 0..1 memunculkan cap dan centang.
 * Selama [busy], garis emas terus berjalan mengelilingi tembok.
 */
@Composable
private fun BrandScreen(draw: Float, stamp: Float, busy: Boolean, modifier: Modifier = Modifier) {
    val turn by rememberInfiniteTransition(label = "memuat").animateFloat(
        0f, 1f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "putaran"
    )
    Box(
        modifier.fillMaxSize().background(SipantauThemeTokens.status.brand)
            .semantics { contentDescription = "Memuat Tera Benteng" },
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(24.dp)) {
            Canvas(Modifier.size(168.dp)) {
                val unit = size.minDimension / 212f
                plan(center, unit) {
                    part(FortPath, 0f, draw, Color.White.copy(alpha = 0.38f), 2.4f)
                    if (busy) part(FortPath, turn, turn + 0.24f, Gold, 4f)
                }
                if (stamp > 0f) {
                    // Cap ditekan: mulai sedikit lebih besar, lalu pas di tempatnya.
                    plan(center, unit * 0.54f * (1.25f - 0.25f * stamp)) {
                        drawPath(SealPath, Color.White.copy(alpha = stamp))
                    }
                    plan(center, unit * 0.54f) {
                        part(TickPath, 0f, ((stamp - 0.35f) / 0.65f).coerceIn(0f, 1f), Gold, 19f)
                    }
                }
            }
            Text(
                "Tera Benteng", color = Color.White, style = MaterialTheme.typography.headlineMedium,
                modifier = Modifier.alpha(stamp)
            )
        }
    }
}

/** Animasi pembuka, sekitar satu detik. Data sudah mulai dimuat di belakangnya. */
@Composable
fun OpeningScreen(onDone: () -> Unit) {
    val draw = remember { Animatable(0f) }
    val stamp = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        draw.animateTo(1f, tween(480, easing = CubicBezierEasing(0.4f, 0f, 0.2f, 1f)))
        stamp.animateTo(1f, tween(360, easing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)))
        onDone()
    }
    BrandScreen(draw.value, stamp.value, busy = false)
}

/** Lanjutan animasi pembuka selama data akun masih dimuat. */
@Composable
fun BrandLoading() = BrandScreen(draw = 1f, stamp = 1f, busy = true)
