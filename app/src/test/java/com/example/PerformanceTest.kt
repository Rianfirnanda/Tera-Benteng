package com.example

import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.buildNotices
import com.example.ui.components.tileMeters
import com.example.ui.components.worldTile
import com.example.ui.screens.guestLogCsv
import org.junit.Assert.assertTrue
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.Performance
import com.example.data.ShiftScheduleItem
import com.example.data.VerificationStatus
import com.example.data.WorkRecords
import com.example.data.WorkTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PerformanceTest {
    private fun report(day: String, done: Int, total: Int, status: VerificationStatus) = ExecutionLogItem(
        id = day, dateLabel = "", timeLabel = "", qrCode = "", locationName = "", division = Division.CLEANING, summary = "",
        checklistDone = done, checklistTotal = total, verificationStatus = status, dateKey = day
    )

    private fun shift(day: String, name: String) = ShiftScheduleItem(dayLabel = "", dateLabel = day, timeRange = name, shiftName = name, dateKey = day)

    @Test
    fun `tanpa data tidak ada nilai`() {
        val p = Performance.of(WorkRecords(), "2026-12", today = "2026-12-04")
        assertNull(p.score)
        assertNull(p.quality.ratio)
        assertEquals(4, p.attendance.total)
    }

    @Test
    fun `jadwal menentukan hari kerja dan laporan yang belum dicek tidak dihitung`() {
        // 1 Desember 2026 hari Selasa. Tanggal 2 libur, Sabtu tanggal 5 masuk.
        val p = Performance.of(
            WorkRecords(
                presentDays = setOf("2026-12-01", "2026-12-03", "2026-12-05", "2026-11-30"),
                shifts = listOf(shift("2026-12-02", "Libur"), shift("2026-12-05", "Shift Pagi")),
                reports = listOf(
                    report("2026-12-01", 4, 4, VerificationStatus.APPROVED), report("2026-12-03", 2, 4, VerificationStatus.REJECTED),
                    report("2026-12-05", 4, 4, VerificationStatus.PENDING), report("2026-11-30", 0, 9, VerificationStatus.REJECTED)
                )
            ),
            "2026-12", today = "2026-12-06"
        )
        assertEquals(3 to 4, p.attendance.done to p.attendance.total)
        assertEquals(10 to 12, p.sop.done to p.sop.total)
        assertEquals(1 to 2, p.quality.done to p.quality.total)
        assertEquals((0.75f * 25 + 10f / 12 * 35 + 0.5f * 25) / 85, p.score!!, 0.0001f)
    }

    @Test
    fun `respons dihitung dari kejadian yang dilaporkan bulan itu`() {
        fun ticket(day: String, minutes: Long?) = WorkTime.millisOfIso("${day}T05:00:00.000Z")!!.let { at ->
            IncidentTicket(day, "", "", IncidentPriority.HIGH, "", "", minutes != null, createdAtMillis = at, respondedAtMillis = minutes?.let { at + it * 60_000 } ?: 0L)
        }
        val now = WorkTime.millisOfIso("2026-12-04T05:05:00.000Z")!!
        // Tepat waktu, terlambat, belum ditangani, bulan lain, dan yang baru lima menit (belum dinilai).
        val tickets = listOf(ticket("2026-12-01", 10), ticket("2026-12-02", 40), ticket("2026-12-03", null), ticket("2026-11-03", 5), ticket("2026-12-04", null))
        val p = Performance.of(WorkRecords(incidents = tickets), "2026-12", "2026-12-04", now)
        assertEquals(1 to 3, p.response.done to p.response.total)
    }

    @Test
    fun `notifikasi berisi hasil pemeriksaan, terbaru di atas`() {
        val now = WorkTime.millisOfIso("2026-12-28T05:00:00.000Z")!!
        fun log(id: String, status: VerificationStatus, daysAgo: Int) = report("2026-12-01", 1, 1, status).copy(id = id, createdAtMillis = now - daysAgo * 86_400_000L, rejectionReason = "Buram")
        val list = buildNotices(
            emptyList(),
            listOf(log("lama", VerificationStatus.APPROVED, 2), log("a", VerificationStatus.REJECTED, 2), log("b", VerificationStatus.APPROVED, 1), log("c", VerificationStatus.PENDING, 0)),
            shift("2026-12-28", "Shift Pagi"), now
        )
        assertEquals(listOf("shift_2026-12-28", "log_b", "log_a"), list.map { it.id })
    }

    @Test
    fun `ekspor logbook aman dari rumus dan tanda kutip`() {
        val csv = guestLogCsv(listOf(GuestLogEntry("1", "=HYPERLINK(1)", "PT \"Maju\"; Jaya", "T1", "09.10 WIB", null, GuestStatus.INSIDE)))
        val row = csv.lines()[1]
        assertTrue(row, row.contains("\"'=HYPERLINK(1)\"") && row.contains("\"PT \"\"Maju\"\"; Jaya\""))
    }

    @Test
    fun `petak peta sesuai koordinat kantor`() {
        val (x, y) = worldTile(0.0, 0.0, 1)
        assertEquals(1.0, x, 1e-9); assertEquals(1.0, y, 1e-9)
        assertEquals(152.5, tileMeters(-3.7713, 18), 0.5)
    }

    @Test
    fun `kalender bulan`() {
        assertEquals(29, WorkTime.monthDays("2028-02").size)
        assertEquals("2027-01", WorkTime.shiftMonth("2026-12", 1))
        assertEquals("2025-12", WorkTime.shiftMonth("2026-01", -1))
        assertEquals(1, WorkTime.weekday("2026-12-01"))
        assertEquals(6, WorkTime.weekday("2026-12-06"))
    }
}
