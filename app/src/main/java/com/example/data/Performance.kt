package com.example.data

/** Catatan kerja satu petugas, bahan hitungan [Performance]. */
data class WorkRecords(
    val presentDays: Set<String> = emptySet(),
    val shifts: List<ShiftScheduleItem> = emptyList(),
    val reports: List<ExecutionLogItem> = emptyList()
)

/** Satu ukuran kinerja: [done] dari [total]. Tanpa data, nilainya null dan tidak ikut dihitung. */
data class Measure(val done: Int, val total: Int) {
    val ratio: Float? get() = if (total > 0) (done.toFloat() / total).coerceAtMost(1f) else null
}

/**
 * Kinerja pribadi sebulan. Cara hitungnya sama dengan rekap web, kecuali penanganan kejadian
 * yang merupakan nilai tim, sehingga bobot tiga ukuran sisanya dibagi ulang.
 */
data class Performance(val attendance: Measure, val sop: Measure, val quality: Measure) {
    val score: Float?
        get() {
            val parts = listOf(attendance to 25, sop to 35, quality to 25).mapNotNull { (m, w) -> m.ratio?.let { it to w } }
            // Kehadiran saja belum menggambarkan hasil kerja.
            if (sop.ratio == null || parts.isEmpty()) return null
            return parts.sumOf { (r, w) -> (r * w).toDouble() }.toFloat() / parts.sumOf { it.second }
        }

    companion object {
        fun of(records: WorkRecords, month: String, today: String = WorkTime.dateKey()): Performance {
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
                quality = Measure(accepted, accepted + rejected)
            )
        }
    }
}
