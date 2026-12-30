package com.example.data

/** Catatan kerja satu petugas, bahan hitungan [Performance]. */
data class WorkRecords(
    val presentDays: Set<String> = emptySet(),
    val shifts: List<ShiftScheduleItem> = emptyList(),
    val reports: List<ExecutionLogItem> = emptyList(),
    val incidents: List<IncidentTicket> = emptyList()
)

/** Satu ukuran kinerja: [done] dari [total]. Tanpa data, nilainya null dan tidak ikut dihitung. */
data class Measure(val done: Int, val total: Int) {
    val ratio: Float? get() = if (total > 0) (done.toFloat() / total).coerceAtMost(1f) else null
}

/**
 * Kinerja pribadi sebulan dengan bobot dari dokumen rancangan: kehadiran 25, SOP 35, kualitas 25, respons 15.
 * Ukuran tanpa data tidak dihitung dan bobotnya dibagi ke ukuran lain. Respons di sini hanya dari kejadian
 * yang dilaporkan petugas itu sendiri; web memakai kejadian seluruh tim.
 */
data class Performance(val attendance: Measure, val sop: Measure, val quality: Measure, val response: Measure) {
    val score: Float?
        get() {
            val parts = listOf(attendance to 25, sop to 35, quality to 25, response to 15).mapNotNull { (m, w) -> m.ratio?.let { it to w } }
            // Kehadiran saja belum menggambarkan hasil kerja.
            if (sop.ratio == null || parts.isEmpty()) return null
            return parts.sumOf { (r, w) -> (r * w).toDouble() }.toFloat() / parts.sumOf { it.second }
        }

    val rating: String
        get() = when (val s = score) {
            null -> "Belum ada laporan"
            else -> if (s >= 0.9f) "Sangat baik" else if (s >= 0.8f) "Baik" else if (s >= 0.7f) "Cukup" else "Perlu ditingkatkan"
        }

    companion object {
        const val RESPONSE_MILLIS = 15 * 60_000L

        fun of(records: WorkRecords, month: String, today: String = WorkTime.dateKey(), now: Long = System.currentTimeMillis()): Performance {
            val days = WorkTime.monthDays(month).filter { it <= today }
            val planned = records.shifts.associate { it.dateKey to (it.kind != ShiftKind.OFF) }
            // Ikut jadwal kalau ada, kalau tidak Senin sampai Jumat.
            val expected = days.count { planned[it] ?: (WorkTime.weekday(it) < 5) }
            val mine = records.reports.filter { it.dateKey.startsWith(month) }
            val accepted = mine.count { it.verificationStatus == VerificationStatus.APPROVED }
            val rejected = mine.count { it.verificationStatus == VerificationStatus.REJECTED }
            return Performance(
                attendance = Measure(days.count { it in records.presentDays }, expected),
                sop = Measure(mine.sumOf { it.checklistDone }, mine.sumOf { it.checklistTotal }),
                quality = Measure(accepted, accepted + rejected),
                // Mulai ditangani dalam 15 menit. Kejadian yang masih baru belum dinilai.
                response = records.incidents.filter {
                    it.createdAtMillis > 0 && WorkTime.dateKey(it.createdAtMillis).startsWith(month) &&
                        (it.respondedAtMillis > 0 || now - it.createdAtMillis >= RESPONSE_MILLIS)
                }.let { mineToo -> Measure(mineToo.count { it.respondedAtMillis > 0 && it.respondedAtMillis - it.createdAtMillis <= RESPONSE_MILLIS }, mineToo.size) }
            )
        }
    }
}
