package com.example.data

enum class NoticeKind(val tab: String) { APPROVED("Verifikasi"), REDO("Verifikasi"), SHIFT("Penugasan"), ANNOUNCEMENT("Pengumuman") }

/** Satu baris di halaman Notifikasi. [target] adalah ID tugas yang dibuka saat diketuk, bila ada. */
data class Notice(val id: String, val kind: NoticeKind, val title: String, val body: String, val millis: Long, val target: String? = null, val urgent: Boolean = false)

/** Pengumuman, hasil pemeriksaan laporan, dan jadwal hari ini, terbaru di atas. */
fun buildNotices(
    broadcasts: List<BroadcastNotification>,
    reports: List<ExecutionLogItem>,
    shift: ShiftScheduleItem?,
    nowMillis: Long = System.currentTimeMillis()
): List<Notice> {
    // Yang harus diulang tampil seminggu; yang disetujui cukup sehari, supaya pengumuman tidak tenggelam.
    val checked = reports.filter {
        val days = when (it.verificationStatus) { VerificationStatus.PENDING -> 0; VerificationStatus.APPROVED -> 1; VerificationStatus.REJECTED -> 7 }
        days > 0 && it.createdAtMillis >= nowMillis - days * 86_400_000L
    }.map {
        val approved = it.verificationStatus == VerificationStatus.APPROVED
        Notice(
            "log_${it.id}", if (approved) NoticeKind.APPROVED else NoticeKind.REDO,
            if (approved) "Pekerjaan Disetujui" else "Perlu Diulang",
            if (approved) "Tugas \"${it.locationName}\" telah disetujui pengawas."
            else "Tugas \"${it.locationName}\": ${it.rejectionReason?.trim()?.trimEnd('.')?.ifBlank { null } ?: "foto atau hasilnya belum sesuai"}.",
            WorkTime.millisOfIso(it.verifiedAt) ?: it.createdAtMillis, it.checkpointId
        )
    }
    val news = broadcasts.map { Notice("news_${it.id}", NoticeKind.ANNOUNCEMENT, it.title, it.body, it.createdAtMillis, urgent = it.isUrgent) }
    val today = shift?.takeIf { it.kind != ShiftKind.OFF }?.let {
        Notice("shift_${it.dateKey}", NoticeKind.SHIFT, "Jadwal Hari Ini", "${it.shiftName}, ${it.timeRange}.", nowMillis)
    }
    return listOfNotNull(today) + (checked + news).sortedByDescending { it.millis }
}
