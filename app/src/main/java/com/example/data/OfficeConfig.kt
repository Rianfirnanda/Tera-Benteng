package com.example.data

import android.location.Location
import android.os.Build
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Konfigurasi koordinat kantor BPS Kabupaten Bengkulu Tengah.
 * Ubah konstanta OFFICE_LAT dan OFFICE_LNG sesuai titik pusat gedung kantor Anda.
 */
object OfficeConfig {
    const val OFFICE_NAME = "BPS Kabupaten Bengkulu Tengah"

    // TODO: Sesuaikan titik koordinat gedung kantor Anda di sini
    const val OFFICE_LAT = -3.719684
    const val OFFICE_LNG = 102.317756

    // Radius geofence maksimal dalam meter
    const val MAX_GEOFENCE_RADIUS_METERS = 50.0

    /**
     * Menghitung jarak Haversine antara dua koordinat GPS dalam satuan meter.
     */
    fun haversineDistanceMeters(
        lat1: Double,
        lng1: Double,
        lat2: Double = OFFICE_LAT,
        lng2: Double = OFFICE_LNG
    ): Double {
        val earthRadiusMeters = 6_371_000.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLng = Math.toRadians(lng2 - lng1)
        val a = sin(dLat / 2).pow(2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
            sin(dLng / 2).pow(2)
        val c = 2 * asin(sqrt(a.coerceIn(0.0, 1.0)))
        return earthRadiusMeters * c
    }

    /**
     * Memeriksa apakah objek Location berasal dari penyedia lokasi palsu (Fake GPS / Mock Location).
     */
    @Suppress("DEPRECATION")
    fun isLocationMocked(location: Location): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            location.isMock
        } else {
            location.isFromMockProvider
        }
    }

    fun formatCoordinates(lat: Double, lng: Double): String {
        return String.format("%.6f, %.6f", lat, lng)
    }
}
