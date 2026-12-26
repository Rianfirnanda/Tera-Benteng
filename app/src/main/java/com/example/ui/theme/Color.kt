package com.example.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

val LightColors = lightColorScheme(
    primary = Color(0xFF0066DB),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE1EEFF),
    onPrimaryContainer = Color(0xFF003E85),
    secondary = Color(0xFF2B7A8C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE0F0F3),
    onSecondaryContainer = Color(0xFF11404B),
    background = Color(0xFFF2F2F7),
    onBackground = Color(0xFF1C1C1E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF1C1C1E),
    surfaceVariant = Color(0xFFE5E5EA),
    onSurfaceVariant = Color(0xFF636366),
    outline = Color(0xFFD8D8DD),
    outlineVariant = Color(0xFFE5E5EA),
    error = Color(0xFFD70015),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFFE5E7),
    onErrorContainer = Color(0xFFA8000F),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF2F2F7),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFE5E5EA)
)

val DarkColors = darkColorScheme(
    primary = Color(0xFF3D9BFF),
    onPrimary = Color(0xFF00172E),
    primaryContainer = Color(0xFF0B2E52),
    onPrimaryContainer = Color(0xFFCFE5FF),
    secondary = Color(0xFF6CBBC9),
    onSecondary = Color(0xFF0A2A32),
    secondaryContainer = Color(0xFF173D47),
    onSecondaryContainer = Color(0xFFCDECEF),
    background = Color(0xFF000000),
    onBackground = Color(0xFFFFFFFF),
    surface = Color(0xFF1C1C1E),
    onSurface = Color(0xFFFFFFFF),
    surfaceVariant = Color(0xFF2C2C2E),
    onSurfaceVariant = Color(0xFFAEAEB2),
    outline = Color(0xFF38383A),
    outlineVariant = Color(0xFF38383A),
    error = Color(0xFFFF6961),
    onError = Color(0xFF2B0A09),
    errorContainer = Color(0xFF40161A),
    onErrorContainer = Color(0xFFFFB3AE),
    surfaceContainerLowest = Color(0xFF000000),
    surfaceContainerLow = Color(0xFF1C1C1E),
    surfaceContainer = Color(0xFF1C1C1E),
    surfaceContainerHigh = Color(0xFF2C2C2E),
    surfaceContainerHighest = Color(0xFF3A3A3C)
)

@Immutable
data class StatusColors(
    val success: Color,
    val successContainer: Color,
    val successText: Color,
    val warning: Color,
    val warningContainer: Color,
    val warningText: Color,
    val dangerText: Color,
    val surface2: Color,
    val sosRed: Color = Color(0xFFC2413B),
    val onSosRed: Color = Color(0xFFFFFFFF)
)

val LightStatusColors = StatusColors(
    success = Color(0xFF248A3D),
    successContainer = Color(0xFFE2F6E7),
    successText = Color(0xFF1B6E30),
    warning = Color(0xFFC93400),
    warningContainer = Color(0xFFFFF1DC),
    warningText = Color(0xFF8F4700),
    dangerText = Color(0xFFB8000F),
    surface2 = Color(0xFFE5E5EA),
    sosRed = Color(0xFFD70015),
    onSosRed = Color(0xFFFFFFFF)
)

val DarkStatusColors = StatusColors(
    success = Color(0xFF30D158),
    successContainer = Color(0xFF10331B),
    successText = Color(0xFF7BE495),
    warning = Color(0xFFFF9F0A),
    warningContainer = Color(0xFF3A2706),
    warningText = Color(0xFFFFC56B),
    dangerText = Color(0xFFFF8F88),
    surface2 = Color(0xFF3A3A3C),
    sosRed = Color(0xFFD70015),
    onSosRed = Color(0xFFFFFFFF)
)

val LocalStatusColors = staticCompositionLocalOf { LightStatusColors }
