package com.example

import androidx.test.core.app.ApplicationProvider
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.DutyWatch
import com.example.data.ShiftScheduleItem
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.WorkTime
import com.example.data.buildNotices
import com.example.data.buildStaffNotices
import com.example.data.firebase.PasswordLogin
import com.example.data.timeSpan
import com.example.push.ShiftReminders
import com.example.utils.PersonCode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class DutyTest {
    private fun at(time: String) = WorkTime.millisOfIso("2026-12-28T${time}:00.000Z")!! - 7 * 3_600_000L
    private fun shift(range: String, name: String = "Shift Pagi", day: String = "2026-12-28") =
        ShiftScheduleItem(dayLabel = "", dateLabel = day, timeRange = range, shiftName = name, dateKey = day)

    @Test
    fun `batas shift, juga yang lewat tengah malam`() {
        assertEquals(at("07:00") to at("15:00"), WorkTime.shiftBounds("2026-12-28", "07.00 - 15.00 WIB"))
        assertEquals(at("23:00") to at("23:00") + 8 * 3_600_000L, WorkTime.shiftBounds("2026-12-28", "23.00 - 07.00 WIB"))
        assertNull(WorkTime.shiftBounds("2026-12-28", "Libur"))
    }

    @Test
    fun `terlambat setelah sepuluh menit`() {
        val shifts = listOf("a" to shift("07.00 - 15.00 WIB"), "b" to shift("07.00 - 15.00 WIB"), "a" to shift("Libur", "Libur"))
        val names = mapOf("a" to "Budi", "b" to "Siti")
        assertTrue(DutyWatch.late(shifts, names, setOf("b"), at("07:09")).isEmpty())
        val late = DutyWatch.late(shifts, names, setOf("b"), at("07:10"))
        assertEquals(listOf("Budi"), late.map { it.name })
        assertEquals("Budi, Shift Pagi mulai pukul 07.00 WIB.", buildStaffNotices(emptyList(), late, emptyList()).single().body)
    }

    @Test
    fun `patroli terlewat hanya selama ada petugas bertugas`() {
        val point = CheckpointTask("p", "QR", "Gerbang", "Depan", Division.SECURITY, TaskFrequency.PATROL_2H, "", 30, TaskStatus.PENDING)
        val duty = listOf(DutyWatch.Duty("a", Division.SECURITY, at("07:00")))
        assertTrue(DutyWatch.missed(listOf(point), duty, emptyMap(), at("09:29")).isEmpty())
        assertEquals(1, DutyWatch.missed(listOf(point), duty, emptyMap(), at("09:30")).size)
        assertTrue(DutyWatch.missed(listOf(point), duty, mapOf("p" to at("08:00")), at("09:30")).isEmpty())
        assertTrue(DutyWatch.missed(listOf(point), emptyList(), emptyMap(), at("12:00")).isEmpty())
    }

    @Test
    fun `pengingat berhenti setelah absen`() {
        val shifts = listOf(shift("07.00 - 15.00 WIB"), shift("Libur", "Libur", "2026-12-29"))
        fun ids(a: AttendanceState, time: String) = ShiftReminders.plan(shifts, a, at(time)).map { it.id.substringBefore("_") }
        assertEquals(listOf("shift", "telat", "pulang"), ids(AttendanceState(), "06:00"))
        assertEquals(listOf("telat", "pulang"), ids(AttendanceState(), "06:50"))
        assertEquals(listOf("pulang"), ids(AttendanceState("x", true, "06.55 WIB"), "06:56"))
        assertTrue(ids(AttendanceState("x", false, "06.55 WIB", "14.00 WIB"), "14:01").isEmpty())
    }

    @Test
    fun `kode qr tamu`() {
        assertEquals("Budi Santoso" to "BPS Bengkulu Tengah, Security", PersonCode.parse(PersonCode.of("S-1", "Budi Santoso", "Security")))
        assertEquals("Rina Wulandari" to "BPS Provinsi", PersonCode.parse("BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Rina Wulandari\r\nORG:BPS Provinsi\r\nEND:VCARD"))
        assertEquals("Dedi" to "Mitra", PersonCode.parse("MECARD:N:Dedi;ORG:Mitra;;"))
        assertEquals("Agus Mulyadi" to "", PersonCode.parse("Agus Mulyadi"))
        assertNull(PersonCode.parse("https://contoh.id/abc"))
        assertNull(PersonCode.parse("1703065305980002"))
    }

    @Test
    fun `id petugas hanya dikenali di hp yang pernah dipakai`() {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>()
        assertNull(PasswordLogin.emailFor(app, "CS-017"))
        PasswordLogin.rememberAccount(app, "CS-017", "budi@contoh.id")
        assertEquals("budi@contoh.id", PasswordLogin.emailFor(app, " cs-017 "))
        assertEquals("lain@contoh.id", PasswordLogin.emailFor(app, "lain@contoh.id"))
        assertNull(PasswordLogin.emailFor(app, "CS-018"))
        assertEquals("CS-017", PasswordLogin.savedId(app))
        PasswordLogin.setRemember(app, false)
        assertEquals("", PasswordLogin.savedId(app))
    }

    @Test
    fun `titik baru muncul sebagai penugasan dan jam kerja ditulis rentang`() {
        val now = at("08:00")
        val point = CheckpointTask("p", "QR", "Arsip", "Lantai 2", Division.CLEANING, TaskFrequency.DAILY, "", 30, TaskStatus.PENDING, createdAtMillis = now - 3_600_000L)
        assertEquals(listOf("task_p"), buildNotices(emptyList(), emptyList(), null, now, listOf(point, point.copy(id = "lama", createdAtMillis = now - 9 * 86_400_000L))).map { it.id })
        assertEquals("07.05 – 07.25", timeSpan("07.05 WIB", "07.25 WIB"))
        assertEquals("07.25", timeSpan(null, "07.25 WIB"))
    }
}
