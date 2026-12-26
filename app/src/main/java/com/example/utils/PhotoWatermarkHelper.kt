package com.example.utils

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.media.ExifInterface
import android.net.Uri
import androidx.core.content.FileProvider
import com.example.data.OfficeConfig
import com.example.data.WorkTime
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date

object PhotoWatermarkHelper {

    /**
     * Membuat file sementara di cacheDir/camera/ dan mengembalikan URI FileProvider
     * untuk pengambilan foto langsung dari kamera (tanpa akses galeri).
     */
    fun createTempCameraUri(context: Context, prefix: String): Pair<File, Uri> {
        val dir = File(context.cacheDir, "camera").apply { mkdirs() }
        val file = File(dir, "${prefix}_${System.currentTimeMillis()}.jpg")
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        return file to uri
    }

    /**
     * Membaca foto asli dari kamera, menyematkan watermark permanen (tanggal, jam WIB, koordinat GPS),
     * lalu menyimpan hasil akhirnya ke filesDir/evidence/. Mengembalikan null jika file kamera tidak valid.
     */
    fun applyPermanentWatermarkAndSave(
        context: Context,
        sourceFile: File,
        badgeLabel: String,
        locationTitle: String,
        qrOrTag: String,
        latitude: Double,
        longitude: Double,
        distanceMeters: Int
    ): String? = runCatching {
        val decoded = decodeSampledBitmap(sourceFile, maxSide = 1280) ?: return@runCatching null

        val watermarked = drawWatermarkOnBitmap(
            source = decoded,
            badgeLabel = badgeLabel,
            locationTitle = locationTitle,
            qrOrTag = qrOrTag,
            latitude = latitude,
            longitude = longitude,
            distanceMeters = distanceMeters
        )

        val savedPath = saveToEvidenceDir(context, watermarked, qrOrTag)
        if (decoded !== watermarked) decoded.recycle()
        watermarked.recycle()
        runCatching { sourceFile.delete() }
        savedPath
    }.getOrNull()

    private fun drawWatermarkOnBitmap(
        source: Bitmap,
        badgeLabel: String,
        locationTitle: String,
        qrOrTag: String,
        latitude: Double,
        longitude: Double,
        distanceMeters: Int
    ): Bitmap {
        val result = source.copy(Bitmap.Config.ARGB_8888, true) ?: source
        val canvas = Canvas(result)
        val w = result.width.toFloat()
        val h = result.height.toFloat()

        val barHeight = (h * 0.22f).coerceIn(130f, 230f)
        val barTop = h - barHeight

        val scrimPaint = Paint().apply {
            color = Color.argb(218, 15, 27, 45)
            style = Paint.Style.FILL
        }
        canvas.drawRect(0f, barTop, w, h, scrimPaint)

        val accentPaint = Paint().apply {
            color = if (badgeLabel.contains("SEBELUM", ignoreCase = true)) {
                Color.parseColor("#B7791F")
            } else {
                Color.parseColor("#2E7D5B")
            }
            style = Paint.Style.FILL
        }
        canvas.drawRect(0f, barTop, 10f, h, accentPaint)

        val timestamp = formatWatermarkTimestamp()
        val coords = OfficeConfig.formatCoordinates(latitude, longitude)

        val padX = 28f
        val line1Size = (barHeight * 0.21f).coerceIn(22f, 36f)
        val line2Size = (barHeight * 0.16f).coerceIn(18f, 26f)

        val primaryText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = line1Size
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val secondaryText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#DDE3EC")
            textSize = line2Size
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        }

        val line1Y = barTop + barHeight * 0.32f
        val line2Y = barTop + barHeight * 0.60f
        val line3Y = barTop + barHeight * 0.85f

        canvas.drawText("$badgeLabel • $locationTitle ($qrOrTag)", padX, line1Y, primaryText)
        canvas.drawText("$timestamp • ${OfficeConfig.activeOfficeName}", padX, line2Y, secondaryText)
        canvas.drawText("GPS: $coords • Jarak $distanceMeters m dari kantor", padX, line3Y, secondaryText)

        // Badge label pill on top-left corner
        val pillPaddingH = 18f
        val pillText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = (w * 0.025f).coerceIn(18f, 28f)
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val bounds = Rect()
        pillText.getTextBounds(badgeLabel, 0, badgeLabel.length, bounds)
        val pillRectLeft = 24f
        val pillRectTop = 24f
        val pillRectRight = pillRectLeft + bounds.width() + pillPaddingH * 2
        val pillRectBottom = pillRectTop + bounds.height() + 22f
        canvas.drawRoundRect(pillRectLeft, pillRectTop, pillRectRight, pillRectBottom, 12f, 12f, accentPaint)
        canvas.drawText(badgeLabel, pillRectLeft + pillPaddingH, pillRectBottom - 11f, pillText)

        return result
    }

    private fun decodeSampledBitmap(file: File, maxSide: Int): Bitmap? {
        if (!file.exists() || file.length() == 0L) return null
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, boundsOpts)
        var sample = 1
        while (boundsOpts.outWidth / sample > maxSide || boundsOpts.outHeight / sample > maxSide) {
            sample *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
        val bitmap = BitmapFactory.decodeFile(file.absolutePath, decodeOpts) ?: return null
        // Banyak HP menyimpan foto miring dan hanya menandai arahnya di EXIF.
        val degrees = when (
            runCatching { ExifInterface(file.absolutePath).getAttributeInt(ExifInterface.TAG_ORIENTATION, 0) }.getOrDefault(0)
        ) {
            ExifInterface.ORIENTATION_ROTATE_90 -> 90f
            ExifInterface.ORIENTATION_ROTATE_180 -> 180f
            ExifInterface.ORIENTATION_ROTATE_270 -> 270f
            else -> return bitmap
        }
        val turn = Matrix().apply { postRotate(degrees) }
        return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, turn, true)
    }

    private fun saveToEvidenceDir(context: Context, bitmap: Bitmap, tag: String): String {
        val dir = File(context.filesDir, "evidence").apply { mkdirs() }
        val safeTag = tag.replace(Regex("[^A-Za-z0-9_-]"), "_")
        val file = File(dir, "proof_${safeTag}_${System.currentTimeMillis()}.jpg")
        FileOutputStream(file).use { out ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out)
        }
        return file.absolutePath
    }

    fun formatWatermarkTimestamp(): String {
        val sdf = SimpleDateFormat("dd MMM yyyy • HH.mm.ss", WorkTime.locale).apply { timeZone = WorkTime.zone }
        return "${sdf.format(Date())} WIB"
    }
}
