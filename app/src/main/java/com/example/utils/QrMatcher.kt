package com.example.utils

import com.example.data.CheckpointTask
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import kotlin.math.roundToInt

/** Hasil validasi jarak GPS perangkat terhadap koordinat titik QR ruangan/pos. */
sealed interface RoomGeofenceCheck {
    data class Allowed(
        val distanceMeters: Int?,
        val radiusMeters: Int?
    ) : RoomGeofenceCheck

    data class Blocked(
        val message: String,
        val distanceMeters: Int? = null,
        val radiusMeters: Int? = null
    ) : RoomGeofenceCheck
}

/**
 * Utilitas pencocokan hasil pindaian QR/barcode dari kamera dengan daftar titik checkpoint Firestore
 * serta validasi jarak GPS presisi terhadap koordinat ruangan tujuan.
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

    /** Validasi posisi perangkat terhadap titik koordinat ruangan spesifik (bila dikonfigurasi). */
    fun evaluateRoomGeofence(
        checkpoint: CheckpointTask,
        gps: LiveGpsReading
    ): RoomGeofenceCheck {
        if (!checkpoint.hasCoordinates) {
            return RoomGeofenceCheck.Allowed(distanceMeters = null, radiusMeters = null)
        }
        val targetLat = checkpoint.latitude ?: return RoomGeofenceCheck.Allowed(null, null)
        val targetLng = checkpoint.longitude ?: return RoomGeofenceCheck.Allowed(null, null)
        val maxRadius = (checkpoint.radiusMeters ?: 25).coerceIn(5, 500)

        if (!gps.isPermissionGranted) {
            return RoomGeofenceCheck.Blocked(
                message = "Izin lokasi GPS wajib aktif untuk memvalidasi posisi di ${checkpoint.title}.",
                radiusMeters = maxRadius
            )
        }
        if (gps.isMockDetected) {
            return RoomGeofenceCheck.Blocked(
                message = "Mock location / Fake GPS terdeteksi. Nonaktifkan terlebih dahulu sebelum memindai QR.",
                radiusMeters = maxRadius
            )
        }
        if (!gps.hasFix) {
            return RoomGeofenceCheck.Blocked(
                message = "Sinyal GPS belum terbaca. Aktifkan GPS lalu tekan Segarkan Lokasi sebelum memindai ${checkpoint.title}.",
                radiusMeters = maxRadius
            )
        }

        val distance = OfficeConfig.haversineDistanceMeters(
            lat1 = gps.latitude,
            lng1 = gps.longitude,
            lat2 = targetLat,
            lng2 = targetLng
        ).roundToInt()

        return if (distance <= maxRadius) {
            RoomGeofenceCheck.Allowed(distanceMeters = distance, radiusMeters = maxRadius)
        } else {
            RoomGeofenceCheck.Blocked(
                message = "Jarak Anda $distance m dari ${checkpoint.title} (maks. $maxRadius m). Dekati pintu ruangan lalu pindai ulang.",
                distanceMeters = distance,
                radiusMeters = maxRadius
            )
        }
    }

    /** Parse pasangan koordinat "lat, lng" (mis. hasil salin dari Google Maps). */
    fun parseCoordPair(raw: String): Pair<Double, Double>? {
        val cleaned = raw.trim().replace(Regex("\\s+"), " ")
        val match = Regex("^(-?\\d+(?:\\.\\d+)?)\\s*[,;\\s]\\s*(-?\\d+(?:\\.\\d+)?)$")
            .matchEntire(cleaned) ?: return null
        val lat = match.groupValues[1].toDoubleOrNull() ?: return null
        val lng = match.groupValues[2].toDoubleOrNull() ?: return null
        if (lat !in -90.0..90.0 || lng !in -180.0..180.0) return null
        if (lat == 0.0 && lng == 0.0) return null
        return lat to lng
    }
}
