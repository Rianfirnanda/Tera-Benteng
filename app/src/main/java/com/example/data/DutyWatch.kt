package com.example.data

/** Hitungan yang sama dengan `functions/watch.js`, supaya pengawas melihatnya juga di dalam aplikasi. */
object DutyWatch {
    private const val MINUTE = 60_000L
    private const val HOUR = 60 * MINUTE
    const val LATE_AFTER = 10 * MINUTE
    private const val PATROL_GRACE = 30 * MINUTE

    data class Late(val userId: String, val name: String, val shiftName: String, val startMillis: Long)
    data class Missed(val pointId: String, val title: String, val sinceMillis: Long)
    data class Duty(val userId: String, val division: Division, val since: Long)

    /** Petugas yang shiftnya sudah mulai lebih dari sepuluh menit tetapi belum check-in. */
    fun late(shifts: List<Pair<String, ShiftScheduleItem>>, names: Map<String, String>, present: Set<String>, now: Long): List<Late> {
        val today = WorkTime.dateKey(now)
        return shifts.mapNotNull { (uid, s) ->
            val name = names[uid] ?: return@mapNotNull null
            val start = WorkTime.shiftBounds(s.dateKey, s.timeRange)?.first ?: return@mapNotNull null
            if (s.dateKey != today || uid in present || now - start < LATE_AFTER) null else Late(uid, name, s.shiftName, start)
        }.distinctBy { it.userId }
    }

    /** Titik patroli yang lewat jadwalnya selama ada petugas unit itu yang sedang bertugas. */
    fun missed(points: List<CheckpointTask>, onDuty: List<Duty>, latest: Map<String, Long>, now: Long): List<Missed> = points.mapNotNull { p ->
        val period = when (p.frequency) { TaskFrequency.HOURLY -> HOUR; TaskFrequency.PATROL_2H -> 2 * HOUR; else -> return@mapNotNull null }
        if (p.division != Division.SECURITY) return@mapNotNull null
        val began = onDuty.filter { it.division == p.division }.minOfOrNull { it.since } ?: return@mapNotNull null
        val since = maxOf(latest[p.id] ?: 0L, began)
        if (now - since < period + PATROL_GRACE) null else Missed(p.id, p.title, since)
    }
}
