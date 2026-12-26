package com.example.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.example.R

// Inter (lisensi OFL), berkas statis per bobot supaya aman di semua versi Android.
private val Inter = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold)
)

private fun style(weight: FontWeight, size: Int, line: Int, spacing: Double) = TextStyle(
    fontFamily = Inter, fontWeight = weight, fontSize = size.sp, lineHeight = line.sp, letterSpacing = spacing.sp
)

val AppTypography = Typography(
    displaySmall = style(FontWeight.Bold, 32, 38, -0.6),
    headlineMedium = style(FontWeight.Bold, 28, 34, -0.5),
    headlineSmall = style(FontWeight.SemiBold, 20, 26, -0.3),
    titleLarge = style(FontWeight.SemiBold, 20, 26, -0.3),
    titleMedium = style(FontWeight.SemiBold, 17, 22, -0.2),
    titleSmall = style(FontWeight.SemiBold, 15, 20, -0.1),
    bodyLarge = style(FontWeight.Normal, 17, 24, -0.2),
    bodyMedium = style(FontWeight.Normal, 15, 21, -0.1),
    bodySmall = style(FontWeight.Normal, 13, 18, 0.0),
    labelLarge = style(FontWeight.SemiBold, 17, 22, -0.2),
    labelMedium = style(FontWeight.Medium, 15, 20, -0.1),
    labelSmall = style(FontWeight.Medium, 12, 16, 0.0)
)
