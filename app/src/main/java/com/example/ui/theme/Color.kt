package com.example.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Tiga warna logo BPS dengan arti tetap: biru = tindakan, oranye = menunggu, hijau = selesai. Merah hanya untuk masalah.
val LightColors = lightColorScheme(
    primary = Color(0xFF005A9C),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE4F0F9),
    onPrimaryContainer = Color(0xFF003A66),
    secondary = Color(0xFF005A9C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE4F0F9),
    onSecondaryContainer = Color(0xFF003A66),
    background = Color(0xFFFFFFFF),
    onBackground = Color(0xFF10212E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF10212E),
    surfaceVariant = Color(0xFFE4EAEF),
    onSurfaceVariant = Color(0xFF4D5E6B),
    outline = Color(0xFFC9D3DB),
    outlineVariant = Color(0xFFE2E8ED),
    error = Color(0xFFC4161C),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFCE7E7),
    onErrorContainer = Color(0xFFA31116),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFE4EAEF)
)

val DarkColors = darkColorScheme(
    primary = Color(0xFF7CBCEC),
    onPrimary = Color(0xFF00263F),
    primaryContainer = Color(0xFF12395A),
    onPrimaryContainer = Color(0xFFD3E9FA),
    secondary = Color(0xFF7CBCEC),
    onSecondary = Color(0xFF00263F),
    secondaryContainer = Color(0xFF12395A),
    onSecondaryContainer = Color(0xFFD3E9FA),
    background = Color(0xFF101A22),
    onBackground = Color(0xFFEEF3F6),
    surface = Color(0xFF101A22),
    onSurface = Color(0xFFEEF3F6),
    surfaceVariant = Color(0xFF22313C),
    onSurfaceVariant = Color(0xFFA9B8C3),
    outline = Color(0xFF3A4B58),
    outlineVariant = Color(0xFF263641),
    error = Color(0xFFFF8A85),
    onError = Color(0xFF3A0608),
    errorContainer = Color(0xFF4A1A1D),
    onErrorContainer = Color(0xFFFFC9C6),
    surfaceContainerLowest = Color(0xFF101A22),
    surfaceContainerLow = Color(0xFF16232D),
    surfaceContainer = Color(0xFF16232D),
    surfaceContainerHigh = Color(0xFF1B2A35),
    surfaceContainerHighest = Color(0xFF22313C)
)

@Immutable
data class StatusColors(
    val success: Color,
    val successContainer: Color,
    val successText: Color,
    val warningContainer: Color,
    val warningText: Color,
    val dangerText: Color,
    val surface2: Color,
    /** Bidang biru di bagian atas Beranda dan halaman masuk. */
    val brand: Color,
    val sosRed: Color = Color(0xFFC4161C)
)

val LightStatusColors = StatusColors(
    success = Color(0xFF2F7D1E),
    successContainer = Color(0xFFE8F4E2),
    successText = Color(0xFF256418),
    warningContainer = Color(0xFFFDEFDC),
    warningText = Color(0xFF8A4A00),
    dangerText = Color(0xFFA31116),
    surface2 = Color(0xFFF0F4F7),
    brand = Color(0xFF005A9C)
)

val DarkStatusColors = StatusColors(
    success = Color(0xFF2F7D1E),
    successContainer = Color(0xFF1B3A15),
    successText = Color(0xFF9AD48A),
    warningContainer = Color(0xFF43300F),
    warningText = Color(0xFFFFC98A),
    dangerText = Color(0xFFFF9D99),
    surface2 = Color(0xFF1B2A35),
    brand = Color(0xFF0B416B)
)

val LocalStatusColors = staticCompositionLocalOf { LightStatusColors }
