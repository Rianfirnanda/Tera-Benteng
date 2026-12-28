package com.example.utils

import android.content.Context
import android.graphics.Bitmap
import java.io.File

/** Gambar stiker QR yang terakhir dipindai untuk tiap titik. Hanya di HP ini, tidak diunggah. */
object ScanShot {
    private fun folder(context: Context) = File(context.cacheDir, "pindai").apply { mkdirs() }

    fun save(context: Context, taskId: String, frame: Bitmap) {
        runCatching {
            folder(context).listFiles().orEmpty().filter { it.name.startsWith("$taskId-") }.forEach { it.delete() }
            val scale = (900f / maxOf(frame.width, frame.height)).coerceAtMost(1f)
            val small = Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt(), (frame.height * scale).toInt(), true)
            File(folder(context), "$taskId-${System.currentTimeMillis()}.jpg").outputStream().use { small.compress(Bitmap.CompressFormat.JPEG, 80, it) }
        }
    }

    fun of(context: Context, taskId: String): String? = folder(context).listFiles().orEmpty().filter { it.name.startsWith("$taskId-") }.maxByOrNull { it.name }?.path
}
