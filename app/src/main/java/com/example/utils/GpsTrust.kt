package com.example.utils

import kotlin.math.abs

/** Tanda lokasi atau jam yang tidak bisa dipercaya, selain penanda lokasi palsu dari Android. */
object GpsTrust {
    data class Spot(val latitude: Double, val longitude: Double, val accuracy: Float, val atMillis: Long)

    private const val MAX_SPEED = 100.0 // meter per detik, lebih cepat dari kereta cepat
    private const val MIN_JUMP = 2_000.0
    const val MAX_CLOCK_GAP = 10 * 60_000L

    /** Berpindah jauh dalam waktu yang mustahil. Lokasi kasar dari jaringan tidak dipakai karena memang suka melompat. */
    fun impossibleJump(before: Spot?, now: Spot, distance: (Spot, Spot) -> Double): Boolean {
        if (before == null || before.accuracy > 100f || now.accuracy > 100f) return false
        val seconds = (now.atMillis - before.atMillis) / 1000.0
        val meters = distance(before, now)
        return meters > MIN_JUMP && (seconds <= 0 || meters / seconds > MAX_SPEED)
    }

    /** Jam satelit dibandingkan dengan jam HP yang bisa diubah pengguna. */
    fun clockIsWrong(satelliteMillis: Long, phoneMillis: Long): Boolean = satelliteMillis > 0 && abs(satelliteMillis - phoneMillis) > MAX_CLOCK_GAP
}
