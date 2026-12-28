package com.example.ui.components

import androidx.compose.material3.Text
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.draw.drawWithContent
import android.os.Build
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.graphicsLayer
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

private val Ring = Path().apply { addOval(Rect(Offset.Zero, 92f)) }
private val Gold = Color(0xFFF5BD4D)

/** Menggambar dalam satuan denah: pusat di [center], pojok terjauh berjarak 100 x [scale]. */
private inline fun DrawScope.plan(center: Offset, scale: Float, draw: DrawScope.() -> Unit) =
    withTransform({
        translate(center.x, center.y)
        scale(scale, scale, Offset.Zero)
    }) { draw() }

/** Garis lingkaran di sisi kanan bidang biru. Hanya hiasan, jadi dibuat samar. */
fun Modifier.fortBackdrop(color: Color = Color.White.copy(alpha = 0.08f)): Modifier = clipToBounds().drawBehind {
    val center = Offset(size.width * 0.94f, size.height * 0.46f)
    val unit = 1.15.dp.toPx()
    listOf(0.5f, 1f, 1.32f, 1.72f).forEach { ring ->
        plan(center, unit * ring) { drawPath(Ring, color, style = Stroke(1.2f / ring)) }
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

/** Tanda memuat: satu garis berjalan berputar. */
@Composable
fun FortLoader(modifier: Modifier = Modifier, size: Dp = 56.dp, color: Color = MaterialTheme.colorScheme.primary) {
    val turn by rememberInfiniteTransition(label = "memuat").animateFloat(
        0f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "putaran"
    )
    Canvas(modifier.size(size).semantics { contentDescription = "Memuat" }) {
        plan(center, this.size.minDimension / 224f) {
            drawPath(Ring, color.copy(alpha = 0.18f), style = Stroke(9f, join = StrokeJoin.Round))
            part(Ring, turn, turn + 0.28f, color, 10f)
        }
    }
}

/** Pengisi layar selama daftar dimuat. */
@Composable
fun LoadingBlock() {
    Box(Modifier.fillMaxWidth().padding(vertical = 56.dp), contentAlignment = Alignment.Center) { FortLoader() }
}

/** Bagian [from]..[to] dari jalannya waktu [t], dengan gerak yang melambat di akhir. */
private fun phase(t: Float, from: Float, to: Float): Float = Settle.transform(((t - from) / (to - from)).coerceIn(0f, 1f))

private val Settle = CubicBezierEasing(0.16f, 1f, 0.3f, 1f)

/** Lama animasi pembuka: cukup untuk dikenali, tidak membuat orang menunggu. */
private const val OPENING_MILLIS = 1150

/**
 * Layar logo. [t] 0..1: perisai naik dari tengah layar (tempat ikon layar pembuka sistem berada), kilau melintas,
 * lalu tulisan AKUSO terbuka dari kiri. Selama [busy], busur emas berputar di lintasan yang sama.
 */
@Composable
private fun BrandScreen(t: Float, busy: Boolean) {
    val loop = rememberInfiniteTransition(label = "memuat")
    val turn by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(1300, easing = LinearEasing)), label = "putaran")
    // Baru muncul bila data memang belum siap, jadi tidak berkedip saat internet cepat.
    val wait = remember { Animatable(0f) }
    LaunchedEffect(busy) { if (busy) wait.animateTo(1f, tween(400, delayMillis = 150)) }

    val rise = phase(t, 0f, 0.5f)
    val ring = phase(t, 0.1f, 0.75f)
    val shine = ((t - 0.38f) / 0.42f).coerceIn(0f, 1f)
    val word = phase(t, 0.38f, 0.85f)
    val tag = phase(t, 0.62f, 1f)
    // Android 12 ke atas sudah menampilkan perisai di tengah; di bawahnya perisai memudar masuk.
    val seen = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) 1f else phase(t, 0f, 0.3f)

    Box(
        Modifier.fillMaxSize().background(SipantauThemeTokens.status.brand).semantics { contentDescription = "Memuat AKUSO" },
        contentAlignment = Alignment.Center
    ) {
        Box(Modifier.size(212.dp).graphicsLayer { translationY = -56.dp.toPx() * rise }, contentAlignment = Alignment.Center) {
            Canvas(Modifier.matchParentSize()) {
                plan(center, size.minDimension / 212f) {
                    part(Ring, 0f, ring, Color.White.copy(alpha = 0.22f), 2.2f)
                    if (busy) part(Ring, turn, turn + 0.22f, Gold.copy(alpha = wait.value), 4f)
                }
            }
            val scale = 1.12f - 0.12f * rise
            AppLogo(
                128.dp,
                Modifier.graphicsLayer { alpha = seen; scaleX = scale; scaleY = scale; compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
                    drawContent()
                    if (shine > 0f && shine < 1f) {
                        val x = size.width * (-0.5f + 2f * shine)
                        drawRect(
                            Brush.linearGradient(
                                listOf(Color.Transparent, Color.White.copy(alpha = 0.6f), Color.Transparent),
                                start = Offset(x - size.width * 0.22f, 0f), end = Offset(x + size.width * 0.22f, size.height * 0.3f)
                            ),
                            blendMode = BlendMode.SrcAtop
                        )
                    }
                }
            )
        }
        Column(Modifier.graphicsLayer { translationY = 100.dp.toPx() }, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            BrandName(46.dp, Modifier.graphicsLayer { alpha = if (word > 0f) 1f else 0f; translationX = -14.dp.toPx() * (1f - word) }.drawWithContent {
                clipRect(right = size.width * word) { this@drawWithContent.drawContent() }
            })
            Text(
                "Monitor • Verify • Perform", Modifier.graphicsLayer { alpha = tag; translationY = 6.dp.toPx() * (1f - tag) },
                style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.92f)
            )
        }
    }
}

/** Animasi pembuka, sedikit lebih dari satu detik. Data sudah mulai dimuat di belakangnya. */
@Composable
fun OpeningScreen(onDone: () -> Unit) {
    val t = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        t.animateTo(1f, tween(OPENING_MILLIS, easing = LinearEasing))
        onDone()
    }
    BrandScreen(t.value, busy = false)
}

/** Lanjutan animasi pembuka selama data akun masih dimuat; posisinya sama persis, jadi sambungannya tidak terlihat. */
@Composable
fun BrandLoading() = BrandScreen(1f, busy = true)
