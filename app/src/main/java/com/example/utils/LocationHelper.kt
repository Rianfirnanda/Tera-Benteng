package com.example.utils

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import androidx.core.os.CancellationSignal
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.math.roundToInt

object LocationHelper {
    private const val MAX_AGE_NANOS = 2L * 60 * 1_000_000_000
    private const val GOOD_ACCURACY_METERS = 30f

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
            ?: return noFixReading("HP ini tidak punya layanan lokasi.")

        val bestLocation = recentLastKnown(lm)

        return if (bestLocation != null) {
            runCatching { mapLocationToReading(bestLocation) }
                .getOrElse { noFixReading("Lokasi belum ketemu.") }
        } else {
            noFixReading("Mencari lokasi...")
        }
    }

    @SuppressLint("MissingPermission")
    suspend fun fetchLiveGpsStatus(context: Context): LiveGpsReading {
        val granted = hasLocationPermission(context)
        if (!granted) return noPermissionReading()

        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
            ?: return noFixReading("HP ini tidak punya layanan lokasi.")

        val resolved = freshLocation(context, lm) ?: recentLastKnown(lm)

        return if (resolved != null) {
            runCatching { mapLocationToReading(resolved) }
                .getOrElse { noFixReading("Lokasi belum ketemu.") }
        } else {
            noFixReading("Lokasi belum ketemu. Nyalakan GPS dan coba di dekat jendela.")
        }
    }

    /** Lokasi tersimpan hanya dipakai bila baru; lokasi lama bisa dipakai absen dari rumah. */
    @SuppressLint("MissingPermission")
    private fun recentLastKnown(lm: LocationManager): Location? = runCatching {
        lm.getProviders(true)
            .mapNotNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }
            .filter { SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos < MAX_AGE_NANOS }
            .minByOrNull { it.accuracy }
    }.getOrNull()

    /** GPS dan jaringan ditanya bersamaan: di dalam gedung GPS sering tidak menjawab. */
    @SuppressLint("MissingPermission")
    private suspend fun freshLocation(context: Context, lm: LocationManager): Location? {
        val signal = CancellationSignal()
        val results = Channel<Location?>(Channel.UNLIMITED)
        val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
            .filter { p -> runCatching { lm.isProviderEnabled(p) }.getOrDefault(false) }
        val executor = ContextCompat.getMainExecutor(context)
        providers.forEach { p ->
            runCatching {
                LocationManagerCompat.getCurrentLocation(lm, p, signal, executor) { results.trySend(it) }
            }.onFailure { results.trySend(null) }
        }
        var best: Location? = null
        try {
            withTimeoutOrNull(10_000L) {
                repeat(providers.size) {
                    val loc = results.receive() ?: return@repeat
                    // Satu saja sumber lokasi yang palsu sudah cukup untuk menolak.
                    if (OfficeConfig.isLocationMocked(loc)) { best = loc; return@withTimeoutOrNull }
                    if (best == null || loc.accuracy < best!!.accuracy) best = loc
                    if (loc.accuracy <= GOOD_ACCURACY_METERS) return@withTimeoutOrNull
                }
            }
        } finally {
            signal.cancel()
        }
        return best
    }

    @Volatile private var lastSpot: GpsTrust.Spot? = null

    private fun mapLocationToReading(location: Location): LiveGpsReading {
        val isMock = OfficeConfig.isLocationMocked(location)
        val spot = GpsTrust.Spot(location.latitude, location.longitude, if (location.hasAccuracy()) location.accuracy else Float.MAX_VALUE, location.elapsedRealtimeNanos / 1_000_000)
        val jumped = GpsTrust.impossibleJump(lastSpot, spot) { a, b -> OfficeConfig.haversineDistanceMeters(a.latitude, a.longitude, b.latitude, b.longitude) }
        if (!isMock) lastSpot = spot
        // Umur lokasi dikurangkan, karena lokasi tersimpan bisa berumur beberapa menit.
        val age = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
        val wrongClock = location.provider == LocationManager.GPS_PROVIDER && !isMock && GpsTrust.clockIsWrong(location.time + age, System.currentTimeMillis())
        val dist = OfficeConfig.haversineDistanceMeters(
            location.latitude,
            location.longitude
        ).roundToInt()

        return LiveGpsReading(
            latitude = location.latitude,
            longitude = location.longitude,
            distanceMeters = dist,
            isInsideGeofence = dist <= OfficeConfig.activeRadiusMeters,
            isMockDetected = isMock || jumped,
            isClockWrong = wrongClock,
            hasFix = true,
            sourceLabel = if (isMock || jumped) "Lokasi palsu terdeteksi" else "GPS perangkat aktif",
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
