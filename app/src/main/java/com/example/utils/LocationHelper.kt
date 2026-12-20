package com.example.utils

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import androidx.core.content.ContextCompat
import com.example.data.GpsTestMode
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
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
    fun readGpsStatus(context: Context, testMode: GpsTestMode): LiveGpsReading {
        val granted = hasLocationPermission(context)

        return when (testMode) {
            GpsTestMode.SIM_INSIDE -> {
                val lat = OfficeConfig.OFFICE_LAT + 0.00009
                val lng = OfficeConfig.OFFICE_LNG + 0.00006
                val dist = OfficeConfig.haversineDistanceMeters(lat, lng).roundToInt()
                LiveGpsReading(
                    latitude = lat,
                    longitude = lng,
                    distanceMeters = dist,
                    isInsideGeofence = dist <= OfficeConfig.MAX_GEOFENCE_RADIUS_METERS,
                    isMockDetected = false,
                    sourceLabel = "Simulasi dalam area",
                    isPermissionGranted = granted
                )
            }
            GpsTestMode.SIM_OUTSIDE -> {
                val lat = OfficeConfig.OFFICE_LAT + 0.00125
                val lng = OfficeConfig.OFFICE_LNG + 0.00048
                val dist = OfficeConfig.haversineDistanceMeters(lat, lng).roundToInt()
                LiveGpsReading(
                    latitude = lat,
                    longitude = lng,
                    distanceMeters = dist,
                    isInsideGeofence = false,
                    isMockDetected = false,
                    sourceLabel = "Simulasi luar radius",
                    isPermissionGranted = granted
                )
            }
            GpsTestMode.SIM_MOCK -> {
                LiveGpsReading(
                    latitude = OfficeConfig.OFFICE_LAT,
                    longitude = OfficeConfig.OFFICE_LNG,
                    distanceMeters = 5,
                    isInsideGeofence = true,
                    isMockDetected = true,
                    sourceLabel = "Simulasi Fake GPS terdeteksi",
                    isPermissionGranted = granted
                )
            }
            GpsTestMode.REAL_GPS -> {
                if (!granted) {
                    return LiveGpsReading(
                        latitude = OfficeConfig.OFFICE_LAT,
                        longitude = OfficeConfig.OFFICE_LNG,
                        distanceMeters = 999,
                        isInsideGeofence = false,
                        isMockDetected = false,
                        sourceLabel = "Izin lokasi belum aktif",
                        isPermissionGranted = false
                    )
                }

                val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
                val bestLocation: Location? = lm?.let { manager ->
                    val providers = manager.getProviders(true)
                    providers.mapNotNull { provider ->
                        runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
                    }.minByOrNull { it.accuracy }
                }

                if (bestLocation == null) {
                    return LiveGpsReading(
                        latitude = OfficeConfig.OFFICE_LAT,
                        longitude = OfficeConfig.OFFICE_LNG,
                        distanceMeters = 999,
                        isInsideGeofence = false,
                        isMockDetected = false,
                        sourceLabel = "Menunggu sinyal GPS perangkat",
                        isPermissionGranted = true
                    )
                }

                val isMock = OfficeConfig.isLocationMocked(bestLocation)
                val dist = OfficeConfig.haversineDistanceMeters(
                    bestLocation.latitude,
                    bestLocation.longitude
                ).roundToInt()

                LiveGpsReading(
                    latitude = bestLocation.latitude,
                    longitude = bestLocation.longitude,
                    distanceMeters = dist,
                    isInsideGeofence = dist <= OfficeConfig.MAX_GEOFENCE_RADIUS_METERS,
                    isMockDetected = isMock,
                    sourceLabel = if (isMock) "Mock location terdeteksi" else "GPS perangkat aktif",
                    isPermissionGranted = true
                )
            }
        }
    }
}
