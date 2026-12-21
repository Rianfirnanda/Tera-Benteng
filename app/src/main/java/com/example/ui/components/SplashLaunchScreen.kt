package com.example.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Interactive flat launch/splash screen featuring the Tera Benteng emblem,
 * tactile tap-to-pulse ripple feedback, orbiting arc indicator, and smooth
 * progress sequence. Tap the logo to pulse, or tap "Ketuk untuk lewati" to proceed.
 */
@Composable
fun SplashLaunchScreen(
    onFinished: () -> Unit,
    modifier: Modifier = Modifier
) {
    val scheme = MaterialTheme.colorScheme
    val statusColors = SipantauThemeTokens.status
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    val logoScale = remember { Animatable(0.72f) }
    val logoAlpha = remember { Animatable(0f) }
    val textAlpha = remember { Animatable(0f) }
    val textOffsetY = remember { Animatable(18f) }
    val progress = remember { Animatable(0f) }
    val rippleProgress = remember { Animatable(1f) }

    var statusStep by remember { mutableIntStateOf(0) }
    var canSkip by remember { mutableStateOf(false) }

    val infiniteTransition = rememberInfiniteTransition(label = "splash_ring")
    val ringRotation by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "ring_rotation"
    )
    val ambientPulse by infiniteTransition.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.04f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ambient_pulse"
    )

    val triggerLogoPulse: () -> Unit = {
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        scope.launch {
            launch {
                logoScale.stop()
                logoScale.animateTo(0.90f, animationSpec = tween(durationMillis = 80))
                logoScale.animateTo(
                    targetValue = 1f,
                    animationSpec = spring(
                        dampingRatio = Spring.DampingRatioMediumBouncy,
                        stiffness = Spring.StiffnessMediumLow
                    )
                )
            }
            launch {
                rippleProgress.snapTo(0f)
                rippleProgress.animateTo(
                    targetValue = 1f,
                    animationSpec = tween(durationMillis = 620, easing = FastOutSlowInEasing)
                )
            }
        }
    }

    LaunchedEffect(Unit) {
        launch {
            logoAlpha.animateTo(1f, animationSpec = tween(durationMillis = 360))
        }
        launch {
            logoScale.animateTo(
                targetValue = 1f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessLow
                )
            )
        }
        launch {
            delay(160)
            launch { textAlpha.animateTo(1f, animationSpec = tween(durationMillis = 380)) }
            launch {
                textOffsetY.animateTo(
                    targetValue = 0f,
                    animationSpec = spring(
                        dampingRatio = Spring.DampingRatioNoBouncy,
                        stiffness = Spring.StiffnessMediumLow
                    )
                )
            }
        }
        launch {
            delay(420)
            canSkip = true
        }
        launch {
            progress.animateTo(0.45f, animationSpec = tween(durationMillis = 620, easing = FastOutSlowInEasing))
            statusStep = 1
            progress.animateTo(0.84f, animationSpec = tween(durationMillis = 640, easing = FastOutSlowInEasing))
            statusStep = 2
            progress.animateTo(1f, animationSpec = tween(durationMillis = 340, easing = FastOutSlowInEasing))
            delay(220)
            onFinished()
        }
    }

    val statusText = when (statusStep) {
        0 -> "Memuat aplikasi..."
        1 -> "Menyiapkan ruang kerja..."
        else -> "Siap digunakan"
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(scheme.background)
            .safeDrawingPadding()
            .testTag("splash_launch_screen")
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                enabled = canSkip,
                onClick = onFinished
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier.padding(horizontal = 32.dp)
        ) {
            // Interactive logo with orbiting flat arc indicator & tap ripple ring
            Box(
                modifier = Modifier
                    .size(156.dp)
                    .clip(CircleShape)
                    .semantics { contentDescription = "Logo Tera Benteng, ketuk untuk efek interaktif" }
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = triggerLogoPulse
                    )
                    .testTag("splash_logo_interactive"),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val center = Offset(size.width / 2f, size.height / 2f)
                    val baseRadius = size.minDimension * 0.36f

                    // Subtle breathing hairline ring
                    drawCircle(
                        color = scheme.outline,
                        radius = baseRadius * ambientPulse,
                        center = center,
                        style = Stroke(width = 1.5.dp.toPx())
                    )

                    // Interactive tap ripple ring
                    val rippleT = rippleProgress.value
                    if (rippleT < 0.99f) {
                        val rippleRadius = baseRadius + (size.minDimension * 0.14f) * rippleT
                        drawCircle(
                            color = scheme.primary.copy(alpha = (1f - rippleT) * 0.55f),
                            radius = rippleRadius,
                            center = center,
                            style = Stroke(width = 2.dp.toPx())
                        )
                    }

                    // Rotating crisp primary arc + secondary teal trail
                    val arcDiameter = baseRadius * 2f
                    val arcTopLeft = Offset(center.x - baseRadius, center.y - baseRadius)
                    val arcSize = Size(arcDiameter, arcDiameter)

                    drawArc(
                        color = scheme.primary,
                        startAngle = ringRotation,
                        sweepAngle = 78f,
                        useCenter = false,
                        topLeft = arcTopLeft,
                        size = arcSize,
                        style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
                    )
                    drawArc(
                        color = scheme.secondary,
                        startAngle = ringRotation + 185f,
                        sweepAngle = 36f,
                        useCenter = false,
                        topLeft = arcTopLeft,
                        size = arcSize,
                        style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
                    )
                }

                BrandMark(
                    sizeDp = 76,
                    modifier = Modifier.graphicsLayer {
                        scaleX = logoScale.value
                        scaleY = logoScale.value
                        alpha = logoAlpha.value
                    }
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.graphicsLayer {
                    alpha = textAlpha.value
                    translationY = textOffsetY.value
                }
            ) {
                Text(
                    text = stringResource(R.string.app_name),
                    style = MaterialTheme.typography.headlineMedium,
                    color = scheme.onSurface,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = stringResource(R.string.bps_office_name),
                    style = MaterialTheme.typography.bodyMedium,
                    color = scheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(28.dp))

                FlatProgressBar(
                    progress = progress.value,
                    trackColor = statusColors.surface2,
                    indicatorColor = scheme.primary,
                    modifier = Modifier
                        .width(180.dp)
                        .height(4.dp)
                )

                Spacer(modifier = Modifier.height(12.dp))

                AnimatedContent(
                    targetState = statusText,
                    transitionSpec = {
                        fadeIn(tween(220)) togetherWith fadeOut(tween(180))
                    },
                    label = "splash_status_text"
                ) { text ->
                    Text(
                        text = text,
                        style = MaterialTheme.typography.labelMedium,
                        color = scheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )
                }
            }
        }

        if (canSkip) {
            Text(
                text = "Ketuk untuk lanjut",
                style = MaterialTheme.typography.labelSmall,
                color = scheme.onSurfaceVariant.copy(alpha = 0.72f),
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(horizontal = 24.dp, vertical = 28.dp)
            )
        }
    }
}

/**
 * Compact reusable logo loading indicator for session/profile loading states.
 */
@Composable
fun LogoLoadingIndicator(
    label: String,
    modifier: Modifier = Modifier
) {
    val scheme = MaterialTheme.colorScheme
    val infiniteTransition = rememberInfiniteTransition(label = "logo_loading")
    val rotation by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "logo_loading_rotation"
    )

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Box(
            modifier = Modifier.size(72.dp),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val stroke = 2.5.dp.toPx()
                drawArc(
                    color = scheme.outline,
                    startAngle = 0f,
                    sweepAngle = 360f,
                    useCenter = false,
                    style = Stroke(width = stroke)
                )
                drawArc(
                    color = scheme.primary,
                    startAngle = rotation,
                    sweepAngle = 86f,
                    useCenter = false,
                    style = Stroke(width = stroke, cap = StrokeCap.Round)
                )
            }
            BrandMark(sizeDp = 44)
        }
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = scheme.onSurfaceVariant
        )
    }
}
