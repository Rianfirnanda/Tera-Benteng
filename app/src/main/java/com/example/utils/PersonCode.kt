package com.example.utils

import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter

/** Kode QR kartu petugas, dan pembacaan kode QR tamu untuk logbook. */
object PersonCode {
    private const val PREFIX = "TERA-ID"

    fun of(nip: String, name: String, unit: String): String = listOf(PREFIX, nip, name, unit).joinToString("|") { it.replace("|", " ").trim() }

    /** Nama dan instansi dari kartu petugas, kartu nama digital, atau teks biasa. Alamat situs bukan nama orang. */
    fun parse(raw: String): Pair<String, String>? {
        val text = raw.trim()
        if (text.startsWith("$PREFIX|")) return text.split("|").let { it.getOrElse(2) { "" } to "${com.example.data.OfficeConfig.activeOfficeName}, ${it.getOrElse(3) { "" }}".trimEnd(',', ' ') }
        fun field(vararg keys: String) = keys.firstNotNullOfOrNull { k ->
            Regex("(?im)(?:^|;|MECARD:)$k(?:;[^:\\r\\n]*)?:([^;\\r\\n]+)").find(text)?.groupValues?.get(1)?.trim()?.ifBlank { null }
        }
        if (text.startsWith("BEGIN:VCARD", true) || text.startsWith("MECARD:", true)) return field("FN", "N")?.let { it.replace(",", " ") to field("ORG").orEmpty() }
        if (text.length !in 2..100 || "://" in text || text.lines().size > 1 || text.none { it.isLetter() }) return null
        return text to ""
    }

    fun qr(content: String, side: Int = 240): Bitmap {
        val m = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, side, side, mapOf(EncodeHintType.MARGIN to 1))
        val pixels = IntArray(m.width * m.height) { if (m.get(it % m.width, it / m.width)) Color.BLACK else Color.WHITE }
        return Bitmap.createBitmap(pixels, m.width, m.height, Bitmap.Config.ARGB_8888)
    }
}
