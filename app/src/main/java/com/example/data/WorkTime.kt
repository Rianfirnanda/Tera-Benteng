package com.example.data

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** Semua tanggal kerja dihitung dalam WIB, sama dengan server, tanpa bergantung setelan zona HP. */
object WorkTime {
    private const val HOUR = 3_600_000L

    /** Absen masuk yang belum ditutup masih dianggap shift berjalan selama ini. Shift terpanjang 16 jam (16.00 - 08.00), ditambah waktu untuk check-out terlambat. */
    const val OPEN_SHIFT_MILLIS = 20 * HOUR

    val zone: TimeZone = TimeZone.getTimeZone("Asia/Jakarta")
    val locale: Locale = Locale.forLanguageTag("id-ID")

    private fun format(pattern: String, millis: Long, loc: Locale = locale): String =
        SimpleDateFormat(pattern, loc).apply { timeZone = zone }.format(Date(millis))

    fun dateKey(millis: Long = System.currentTimeMillis()): String = format("yyyy-MM-dd", millis, Locale.US)
    fun dateLabel(millis: Long = System.currentTimeMillis()): String = format("dd MMM yyyy", millis)
    fun longDate(millis: Long = System.currentTimeMillis()): String = format("EEEE, d MMMM", millis)
    fun timeLabel(millis: Long = System.currentTimeMillis()): String = "${format("HH.mm", millis)} WIB"
    fun dateTime(millis: Long): String = if (millis <= 0L) "Baru saja" else format("d MMM, HH.mm", millis)
    fun daysAgoKey(days: Int): String = dateKey(System.currentTimeMillis() - days * 24 * HOUR)

    /** Waktu verifikasi dari web berbentuk "2026-12-28T00:28:00.000Z", dari aplikasi berbentuk "07.28 WIB". */
    fun millisOfIso(text: String?): Long? {
        val s = text?.takeIf { it.length >= 19 && it[10] == 'T' } ?: return null
        return runCatching {
            SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.parse(s.take(19))!!.time
        }.getOrNull()
    }

    /** "Hari ini, 14.20", "Kemarin, 15.10", lalu tanggal. */
    fun relative(millis: Long, now: Long = System.currentTimeMillis()): String = when (dateKey(millis)) {
        dateKey(now) -> "Hari ini, ${format("HH.mm", millis)}"
        dateKey(now - 24 * HOUR) -> "Kemarin, ${format("HH.mm", millis)}"
        else -> dateTime(millis)
    }

    fun isoUtc(millis: Long = System.currentTimeMillis()): String =
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'.000Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date(millis))

    /** Jam mulai dan selesai shift dari "23.00 - 07.00 WIB"; selesai lewat tengah malam jatuh di hari berikutnya. */
    fun shiftBounds(key: String, range: String): Pair<Long, Long>? {
        val times = Regex("""(\d{1,2})[.:](\d{2})""").findAll(range).take(2).map { it.groupValues[1].toInt() * 60 + it.groupValues[2].toInt() }.toList()
        if (times.isEmpty() || key.length != 10) return null
        val midnight = monthStart(key).apply { set(Calendar.DAY_OF_MONTH, key.substring(8, 10).toInt()); set(Calendar.HOUR_OF_DAY, 0) }.timeInMillis
        val start = midnight + times[0] * 60_000L
        val end = midnight + (times.getOrNull(1) ?: (times[0] + 480)) * 60_000L
        return start to if (end <= start) end + 24 * HOUR else end
    }

    /** Benar bila shift selesai keesokan harinya; tepat pukul 00.00 belum dihitung. */
    fun endsNextDay(range: String): Boolean {
        val (start, end) = shiftBounds("2000-01-01", range) ?: return false
        val midnight = shiftBounds("2000-01-02", "00.00")!!.first
        return start < midnight && end > midnight
    }

    fun dayLabel(key: String): String = runCatching {
        format("d MMM yyyy", SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = zone }.parse(key)!!.time)
    }.getOrDefault(key)

    fun fullDate(millis: Long = System.currentTimeMillis()): String = format("EEEE, d MMM yyyy", millis)

    private val monthStart: (String) -> Calendar = { month ->
        Calendar.getInstance(zone).apply {
            clear()
            set(month.substring(0, 4).toInt(), month.substring(5, 7).toInt() - 1, 1, 12, 0)
        }
    }

    /** Bulan "yyyy-MM" digeser [by] bulan. */
    fun shiftMonth(month: String, by: Int): String = dateKey(monthStart(month).apply { add(Calendar.MONTH, by) }.timeInMillis).take(7)
    fun monthLabel(month: String): String = format("MMMM yyyy", monthStart(month).timeInMillis)

    fun shortMonth(month: String): String = format("MMM yyyy", monthStart(month).timeInMillis)

    /** Semua tanggal dalam satu bulan, "yyyy-MM-dd". */
    fun monthDays(month: String): List<String> =
        (1..monthStart(month).getActualMaximum(Calendar.DAY_OF_MONTH)).map { "%s-%02d".format(Locale.US, month, it) }

    /** Senin = 0 sampai Minggu = 6. */
    fun weekday(key: String): Int =
        (monthStart(key).apply { set(Calendar.DAY_OF_MONTH, key.substring(8, 10).toInt()) }.get(Calendar.DAY_OF_WEEK) + 5) % 7

    fun greeting(millis: Long = System.currentTimeMillis()): String =
        when (Calendar.getInstance(zone).apply { timeInMillis = millis }.get(Calendar.HOUR_OF_DAY)) {
            in 4..10 -> "Selamat pagi"
            in 11..14 -> "Selamat siang"
            in 15..17 -> "Selamat sore"
            else -> "Selamat malam"
        }

    private fun week(millis: Long): Pair<Int, Int> {
        val c = Calendar.getInstance(zone, Locale.GERMANY).apply { timeInMillis = millis } // minggu ISO, mulai Senin
        return c.weekYear to c.get(Calendar.WEEK_OF_YEAR)
    }

    /** Apakah laporan ini masih berlaku, atau tugasnya sudah waktunya dikerjakan lagi. */
    fun isStillValid(
        frequency: TaskFrequency,
        rejected: Boolean,
        logMillis: Long,
        nowMillis: Long = System.currentTimeMillis()
    ): Boolean {
        val sameDay = dateKey(logMillis) == dateKey(nowMillis)
        if (rejected && frequency != TaskFrequency.WEEKLY) return sameDay
        return when (frequency) {
            TaskFrequency.HOURLY -> nowMillis - logMillis < HOUR
            TaskFrequency.PATROL_2H -> nowMillis - logMillis < 2 * HOUR
            TaskFrequency.DAILY -> sameDay
            TaskFrequency.WEEKLY -> week(logMillis) == week(nowMillis)
        }
    }

    private val months = listOf("jan", "feb", "mar", "apr", "mei", "jun", "jul", "ag", "sep", "okt", "nov", "des")

    /** Jadwal dari web memakai "2026-12-21", jadwal lama dari HP memakai "21 Des 2026". */
    fun normalizeDateLabel(label: String): String? {
        val s = label.trim()
        if (Regex("""\d{4}-\d{2}-\d{2}""").matches(s)) return s
        val (d, m, y) = Regex("""(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})""").matchEntire(s)?.destructured ?: return null
        val month = months.indexOfFirst { m.lowercase(Locale.US).startsWith(it) } + 1
        return if (month == 0) null else "%s-%02d-%s".format(Locale.US, y, month, d.padStart(2, '0'))
    }

    fun labelForKey(key: String): String = runCatching {
        val parse = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = zone }
        format("EEEE, d MMM", parse.parse(key)!!.time)
    }.getOrDefault(key)
}
