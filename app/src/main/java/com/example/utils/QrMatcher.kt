package com.example.utils

import com.example.data.CheckpointTask

/**
 * Utilitas pencocokan hasil pindaian QR/barcode dari kamera dengan daftar titik checkpoint Firestore.
 * Mendukung payload mentah `cp.qrCode` (format bawaan Web Dashboard Tera Benteng),
 * format huruf kecil/spasi tak sengaja, maupun tautan berawalan `terabenteng://cp/<code>`.
 */
object QrMatcher {

    fun normalizePayload(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        val withoutScheme = when {
            trimmed.startsWith("terabenteng://cp/", ignoreCase = true) ->
                trimmed.substringAfter("terabenteng://cp/")
            trimmed.startsWith("terabenteng://qr/", ignoreCase = true) ->
                trimmed.substringAfter("terabenteng://qr/")
            else -> trimmed
        }
        return withoutScheme.trim().uppercase()
    }

    fun findMatchingCheckpoint(
        rawScannedValue: String,
        checkpoints: List<CheckpointTask>
    ): CheckpointTask? {
        val normalized = normalizePayload(rawScannedValue)
        if (normalized.isEmpty()) return null
        return checkpoints.firstOrNull { cp ->
            cp.qrCode.trim().uppercase() == normalized
        } ?: checkpoints.firstOrNull { cp ->
            cp.id.trim().uppercase() == normalized
        }
    }
}
