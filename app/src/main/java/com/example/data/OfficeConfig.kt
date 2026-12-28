package com.example.data

import android.location.Location
import android.os.Build
import java.util.Locale
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Konfigurasi lokasi kerja. Nama, titik, dan radius sebenarnya diatur Manajer di web, menu Pengaturan;
 * nilai di bawah hanya dipakai sebelum pengaturan itu termuat.
 */
object OfficeConfig {
    const val OFFICE_NAME = "Kantor Utama"

    // Koordinat & radius bawaan (fallback sebelum tersinkron dari Firestore app_config/office_geofence)
    const val OFFICE_LAT = -3.719684
    const val OFFICE_LNG = 102.317756

    // Radius geofence maksimal dalam meter
    const val MAX_GEOFENCE_RADIUS_METERS = 50.0

    @Volatile var activeOfficeName: String = OFFICE_NAME
        private set
    @Volatile var activeLat: Double = OFFICE_LAT
        private set
    @Volatile var activeLng: Double = OFFICE_LNG
        private set
    @Volatile var activeRadiusMeters: Double = MAX_GEOFENCE_RADIUS_METERS
        private set

    fun updateFromRemote(
        latitude: Double,
        longitude: Double,
        radiusMeters: Double,
        siteName: String? = null
    ) {
        if (latitude in -90.0..90.0 && longitude in -180.0..180.0 && !(latitude == 0.0 && longitude == 0.0)) {
            activeLat = latitude
            activeLng = longitude
        }
        if (radiusMeters in 10.0..5000.0) {
            activeRadiusMeters = radiusMeters
        }
        if (!siteName.isNullOrBlank()) {
            activeOfficeName = siteName.trim()
        }
    }

    /**
     * Menghitung jarak Haversine antara dua koordinat GPS dalam satuan meter.
     */
    fun haversineDistanceMeters(
        lat1: Double,
        lng1: Double,
        lat2: Double = activeLat,
        lng2: Double = activeLng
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
        return String.format(Locale.US, "%.6f, %.6f", lat, lng)
    }
}
