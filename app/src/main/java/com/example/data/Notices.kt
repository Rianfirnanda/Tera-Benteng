package com.example.data

enum class NoticeKind(val tab: String) { ALERT("Peringatan"), SHIFT("Penugasan"), NEW_TASK("Penugasan"), APPROVED("Verifikasi"), REDO("Verifikasi"), ANNOUNCEMENT("Sistem") }

/** Satu baris di halaman Notifikasi. [target] adalah ID tugas yang dibuka saat diketuk, bila ada. */
data class Notice(val id: String, val kind: NoticeKind, val title: String, val body: String, val millis: Long, val target: String? = null, val urgent: Boolean = false)

/** Pengumuman, hasil pemeriksaan laporan, dan jadwal hari ini, terbaru di atas. */
fun buildNotices(
    broadcasts: List<BroadcastNotification>,
    reports: List<ExecutionLogItem>,
    shift: ShiftScheduleItem?,
    nowMillis: Long = System.currentTimeMillis(),
    tasks: List<CheckpointTask> = emptyList()
): List<Notice> {
    // Yang harus diulang tampil seminggu; yang disetujui cukup sehari, supaya pengumuman tidak tenggelam.
    val checked = reports.filter {
        val days = when (it.verificationStatus) { VerificationStatus.PENDING -> 0; VerificationStatus.APPROVED -> 1; VerificationStatus.REJECTED -> 7 }
        days > 0 && it.createdAtMillis >= nowMillis - days * 86_400_000L
    }.map {
        val approved = it.verificationStatus == VerificationStatus.APPROVED
        Notice(
            "log_${it.id}", if (approved) NoticeKind.APPROVED else NoticeKind.REDO,
            if (approved) "Pekerjaan Disetujui" else "Audit Diminta",
            if (approved) "Tugas \"${it.locationName}\" telah disetujui ${it.verifiedByName?.let { n -> "oleh $n" } ?: "pengawas"}."
            else "Tugas \"${it.locationName}\" perlu diulang: ${it.rejectionReason?.trim()?.trimEnd('.')?.ifBlank { null } ?: "foto atau hasilnya belum sesuai"}.",
            WorkTime.millisOfIso(it.verifiedAt) ?: it.createdAtMillis, it.checkpointId
        )
    }
    val news = broadcasts.map { Notice("news_${it.id}", NoticeKind.ANNOUNCEMENT, it.title, it.body, it.createdAtMillis, urgent = it.isUrgent) }
    val today = shift?.takeIf { it.kind != ShiftKind.OFF }?.let {
        Notice("shift_${it.dateKey}", NoticeKind.SHIFT, "Pengingat Shift", "${it.shiftName}, ${it.timeRange}. Jangan lupa check-in.", nowMillis)
    }
    val added = tasks.filter { it.createdAtMillis >= nowMillis - 2 * 86_400_000L }.map {
        Notice("task_${it.id}", NoticeKind.NEW_TASK, "Penugasan Baru", "Titik baru: \"${it.title}\", ${it.area}.", it.createdAtMillis, it.id)
    }
    return listOfNotNull(today) + (checked + news + added).sortedByDescending { it.millis }
}

/** Untuk pengawas: petugas terlambat dan patroli terlewat lebih dulu, lalu pengumuman. */
fun buildStaffNotices(broadcasts: List<BroadcastNotification>, late: List<DutyWatch.Late>, missed: List<DutyWatch.Missed>): List<Notice> =
    late.map { Notice("late_${it.userId}", NoticeKind.ALERT, "Terlambat Check-in", "${it.name}, ${it.shiftName} mulai pukul ${WorkTime.timeLabel(it.startMillis)}.", it.startMillis, urgent = true) } +
        missed.map { Notice("patrol_${it.pointId}", NoticeKind.ALERT, "Patroli Terlewat", "${it.title}, terakhir tercatat pukul ${WorkTime.timeLabel(it.sinceMillis)}.", it.sinceMillis, urgent = true) } +
        broadcasts.map { Notice("news_${it.id}", NoticeKind.ANNOUNCEMENT, it.title, it.body, it.createdAtMillis, urgent = it.isUrgent) }.sortedByDescending { it.millis }
