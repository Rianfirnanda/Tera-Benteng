package com.example.utils

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume
import kotlin.math.roundToInt

object LocationHelper {

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    @SuppressLint("MissingPermission")
    fun readCachedGpsStatus(context: Context): LiveGpsReading {
        val granted = hasLocationPermission(context)
        if (!granted) {
            return noPermissionReading()
        }
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
            ?: return noFixReading("Layanan lokasi tidak tersedia di perangkat.")

        val bestLocation: Location? = runCatching {
            lm.getProviders(true)
                .mapNotNull { provider ->
                    runCatching { lm.getLastKnownLocation(provider) }.getOrNull()
                }
                .minByOrNull { it.accuracy }
        }.getOrNull()

        return if (bestLocation != null) {
            runCatching { mapLocationToReading(bestLocation) }
                .getOrElse { noFixReading("Tidak dapat membaca lokasi GPS perangkat.") }
        } else {
            noFixReading("Menunggu sinyal GPS perangkat. Pastikan GPS aktif.")
        }
    }

    @SuppressLint("MissingPermission")
    suspend fun fetchLiveGpsStatus(context: Context): LiveGpsReading {
        val granted = hasLocationPermission(context)
        if (!granted) return noPermissionReading()

        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
            ?: return noFixReading("Layanan lokasi tidak tersedia di perangkat.")

        val fresh = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            withTimeoutOrNull(8_000L) {
                requestCurrentLocationApi30(lm, LocationManager.GPS_PROVIDER)
                    ?: requestCurrentLocationApi30(lm, LocationManager.NETWORK_PROVIDER)
            }
        } else {
            null
        }

        val resolved = fresh ?: runCatching {
            lm.getProviders(true)
                .mapNotNull { provider ->
                    runCatching { lm.getLastKnownLocation(provider) }.getOrNull()
                }
                .minByOrNull { it.accuracy }
        }.getOrNull()

        return if (resolved != null) {
            runCatching { mapLocationToReading(resolved) }
                .getOrElse { noFixReading("Tidak dapat membaca lokasi GPS perangkat.") }
        } else {
            noFixReading("Sinyal GPS belum ditemukan. Pindah ke area terbuka lalu tekan muat ulang.")
        }
    }

    @SuppressLint("MissingPermission")
    private suspend fun requestCurrentLocationApi30(
        lm: LocationManager,
        provider: String
    ): Location? {
        if (!runCatching { lm.isProviderEnabled(provider) }.getOrDefault(false)) return null
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.R) return null
        return suspendCancellableCoroutine { cont ->
            val signal = CancellationSignal()
            cont.invokeOnCancellation { signal.cancel() }
            val mainExecutor = java.util.concurrent.Executor { cmd ->
                android.os.Handler(android.os.Looper.getMainLooper()).post(cmd)
            }
            runCatching {
                lm.getCurrentLocation(provider, signal, mainExecutor) { location ->
                    if (cont.isActive) cont.resume(location)
                }
            }.onFailure {
                if (cont.isActive) cont.resume(null)
            }
        }
    }

    private fun mapLocationToReading(location: Location): LiveGpsReading {
        val isMock = OfficeConfig.isLocationMocked(location)
        val dist = OfficeConfig.haversineDistanceMeters(
            location.latitude,
            location.longitude
        ).roundToInt()

        return LiveGpsReading(
            latitude = location.latitude,
            longitude = location.longitude,
            distanceMeters = dist,
            isInsideGeofence = dist <= OfficeConfig.activeRadiusMeters,
            isMockDetected = isMock,
            hasFix = true,
            sourceLabel = if (isMock) "Mock location terdeteksi" else "GPS perangkat aktif",
            isPermissionGranted = true,
            accuracyMeters = if (location.hasAccuracy()) location.accuracy else null
        )
    }

    private fun noPermissionReading() = LiveGpsReading(
        latitude = OfficeConfig.activeLat,
        longitude = OfficeConfig.activeLng,
        distanceMeters = 0,
        isInsideGeofence = false,
        isMockDetected = false,
        hasFix = false,
        sourceLabel = "Izin lokasi belum diberikan",
        isPermissionGranted = false
    )

    private fun noFixReading(message: String) = LiveGpsReading(
        latitude = OfficeConfig.activeLat,
        longitude = OfficeConfig.activeLng,
        distanceMeters = 0,
        isInsideGeofence = false,
        isMockDetected = false,
        hasFix = false,
        sourceLabel = message,
        isPermissionGranted = true
    )
}
