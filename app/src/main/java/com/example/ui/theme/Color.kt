package com.example.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

val LightColors = lightColorScheme(
    primary = Color(0xFF1E4B8F),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE3ECF8),
    onPrimaryContainer = Color(0xFF0F2B56),
    secondary = Color(0xFF2B7A8C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE0F0F3),
    onSecondaryContainer = Color(0xFF11404B),
    background = Color(0xFFF6F8FB),
    onBackground = Color(0xFF0F1B2D),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0F1B2D),
    surfaceVariant = Color(0xFFEEF2F7),
    onSurfaceVariant = Color(0xFF55627A),
    outline = Color(0xFFDDE3EC),
    outlineVariant = Color(0xFFE7ECF2),
    error = Color(0xFFC2413B),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFBE7E5),
    onErrorContainer = Color(0xFFA32F2A),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF6F8FB),
    surfaceContainer = Color(0xFFEEF2F7),
    surfaceContainerHigh = Color(0xFFE7ECF2),
    surfaceContainerHighest = Color(0xFFDDE3EC)
)

val DarkColors = darkColorScheme(
    primary = Color(0xFF7FA8E6),
    onPrimary = Color(0xFF0B1B33),
    primaryContainer = Color(0xFF1F3558),
    onPrimaryContainer = Color(0xFFD6E4FA),
    secondary = Color(0xFF6CBBC9),
    onSecondary = Color(0xFF0A2A32),
    secondaryContainer = Color(0xFF173D47),
    onSecondaryContainer = Color(0xFFCDECEF),
    background = Color(0xFF0E1624),
    onBackground = Color(0xFFE6ECF5),
    surface = Color(0xFF151F31),
    onSurface = Color(0xFFE6ECF5),
    surfaceVariant = Color(0xFF1C2840),
    onSurfaceVariant = Color(0xFFA3B0C6),
    outline = Color(0xFF2A3752),
    outlineVariant = Color(0xFF222E45),
    error = Color(0xFFEF8A84),
    onError = Color(0xFF2B0A09),
    errorContainer = Color(0xFF43201E),
    onErrorContainer = Color(0xFFF5ADA8),
    surfaceContainerLowest = Color(0xFF0E1624),
    surfaceContainerLow = Color(0xFF121B2B),
    surfaceContainer = Color(0xFF151F31),
    surfaceContainerHigh = Color(0xFF1C2840),
    surfaceContainerHighest = Color(0xFF24324C)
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
    success = Color(0xFF2E7D5B),
    successContainer = Color(0xFFE3F3EB),
    successText = Color(0xFF1E6B4A),
    warning = Color(0xFFB7791F),
    warningContainer = Color(0xFFFBF1DC),
    warningText = Color(0xFF8A5A12),
    dangerText = Color(0xFFA32F2A),
    surface2 = Color(0xFFEEF2F7),
    sosRed = Color(0xFFC2413B),
    onSosRed = Color(0xFFFFFFFF)
)

val DarkStatusColors = StatusColors(
    success = Color(0xFF5DBE92),
    successContainer = Color(0xFF14352A),
    successText = Color(0xFF8FD8B5),
    warning = Color(0xFFE3B15B),
    warningContainer = Color(0xFF3B2E14),
    warningText = Color(0xFFEFCB8A),
    dangerText = Color(0xFFF5ADA8),
    surface2 = Color(0xFF1C2840),
    sosRed = Color(0xFFC2413B),
    onSosRed = Color(0xFFFFFFFF)
)

val LocalStatusColors = staticCompositionLocalOf { LightStatusColors }
