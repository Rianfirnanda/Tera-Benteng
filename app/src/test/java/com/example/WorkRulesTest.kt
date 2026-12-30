package com.example

import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.TaskDraft
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.WorkTime
import com.example.data.firebase.AttendanceLogDoc
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.ShiftScheduleDoc
import com.example.data.firebase.UserProfileDoc
import com.example.push.PushMessage
import com.example.ui.MonitorViewModel
import com.example.ui.buildPeopleToday
import com.example.ui.buildTasks
import com.example.ui.currentAttendance
import com.example.ui.screens.ScanResult
import com.example.ui.screens.checkScan
import com.google.firebase.Timestamp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.OffsetDateTime
import java.util.Date

class WorkRulesTest {
    private fun wib(text: String): Long = OffsetDateTime.parse("$text+07:00").toInstant().toEpochMilli()
    private fun ts(text: String) = Timestamp(Date(wib(text)))

    private fun report(cp: String, at: String, status: String = "PENDING") =
        ExecutionLogDoc(id = "$cp$at", checkpointId = cp, verificationStatus = status, createdAt = ts(at), dateKey = at.take(10), userId = "u1")

    private fun statusAt(frequency: String, log: ExecutionLogDoc, now: String) =
        buildTasks(listOf(CheckpointDoc(id = "cp", frequency = frequency)), listOf(log), emptyMap(), wib(now)).single().status

    @Test
    fun `tugas per jam terbuka lagi setelah satu jam`() {
        val log = report("cp", "2026-12-21T08:00:00")
        assertEquals(TaskStatus.DONE, statusAt("HOURLY", log, "2026-12-21T08:59:00"))
        assertEquals(TaskStatus.PENDING, statusAt("HOURLY", log, "2026-12-21T09:01:00"))
        assertEquals(TaskStatus.DONE, statusAt("PATROL_2H", log, "2026-12-21T09:59:00"))
        assertEquals(TaskStatus.PENDING, statusAt("PATROL_2H", log, "2026-12-21T10:01:00"))
    }

    @Test
    fun `tugas harian dan mingguan mengikuti kalender WIB`() {
        val log = report("cp", "2026-12-21T06:30:00") // Senin; masih hari Minggu menurut UTC
        assertEquals(TaskStatus.DONE, statusAt("DAILY", log, "2026-12-21T23:59:00"))
        assertEquals(TaskStatus.PENDING, statusAt("DAILY", log, "2026-12-22T00:01:00"))
        assertEquals(TaskStatus.DONE, statusAt("WEEKLY", log, "2026-12-27T23:00:00"))
        assertEquals(TaskStatus.PENDING, statusAt("WEEKLY", log, "2026-12-28T00:01:00"))
    }

    @Test
    fun `laporan yang ditolak tetap terlihat sampai dikirim ulang`() {
        val rejected = report("cp", "2026-12-21T08:00:00", "REJECTED")
        assertEquals(TaskStatus.REJECTED, statusAt("HOURLY", rejected, "2026-12-21T11:00:00"))
        val again = report("cp", "2026-12-21T11:05:00")
        val task = buildTasks(listOf(CheckpointDoc(id = "cp")), listOf(rejected, again), emptyMap(), wib("2026-12-21T11:10:00")).single()
        assertEquals(TaskStatus.DONE, task.status)
    }

    @Test
    fun `foto lama tidak ikut terpakai saat tugas diulang`() {
        val old = report("cp", "2026-12-21T08:00:00", "REJECTED").copy(afterPhotoRef = "executions/u1/lama.jpg")
        val now = wib("2026-12-21T09:00:00")
        assertNull(buildTasks(listOf(CheckpointDoc(id = "cp")), listOf(old), emptyMap(), now).single().afterPhotoPath)
        val draft = mapOf("cp" to TaskDraft(afterPhotoPath = "/data/baru.jpg"))
        assertEquals("/data/baru.jpg", buildTasks(listOf(CheckpointDoc(id = "cp")), listOf(old), draft, now).single().afterPhotoPath)
    }

    @Test
    fun `shift malam tetap bisa absen pulang setelah tengah malam`() {
        val night = AttendanceLogDoc(id = "a", dateKey = "2026-12-21", status = "CHECKED_IN", createdAt = ts("2026-12-21T22:50:00"))
        assertEquals("a", currentAttendance(listOf(night), wib("2026-12-22T07:05:00"))?.id)
        assertNull(currentAttendance(listOf(night.copy(status = "CHECKED_OUT")), wib("2026-12-22T07:05:00")))
        // Shift 16.00 - 08.00: check-in lebih awal dan check-out sedikit terlambat tetap satu shift.
        val long = night.copy(createdAt = ts("2026-12-21T15:40:00"))
        assertEquals("a", currentAttendance(listOf(long), wib("2026-12-22T08:30:00"))?.id)
        // Lupa absen pulang kemarin pagi tidak boleh menghalangi absen hari ini.
        val forgot = night.copy(createdAt = ts("2026-12-21T07:00:00"))
        assertNull(currentAttendance(listOf(forgot), wib("2026-12-22T06:50:00")))
    }

    @Test
    fun `scan menolak qr asing, tugas selesai, dan patroli di luar urutan`() {
        fun task(id: String, order: Int, status: TaskStatus, division: Division = Division.SECURITY) = CheckpointTask(
            id = id, qrCode = "QR-$id", title = id, area = "", division = division, frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "", slaMinutes = 30, status = status, routeOrder = order
        )
        val patrol = listOf(task("A", 1, TaskStatus.DONE), task("B", 2, TaskStatus.PENDING), task("C", 3, TaskStatus.PENDING))
        assertTrue(checkScan("QR-X", patrol) is ScanResult.Refused)
        assertTrue(checkScan("QR-A", patrol) is ScanResult.Refused)
        assertEquals(ScanResult.Refused("Patroli B dulu."), checkScan("QR-C", patrol))
        assertEquals("B", (checkScan("qr-b", patrol) as ScanResult.Open).task.id)
        val cleaning = patrol.map { it.copy(division = Division.CLEANING) }
        assertEquals("C", (checkScan("QR-C", cleaning) as ScanResult.Open).task.id)
    }

    @Test
    fun `kunci scan berakhir setelah satu jam`() {
        val now = wib("2026-12-21T08:00:00")
        assertFalse(TaskDraft().isUnlocked(now))
        assertTrue(TaskDraft(scannedAtMillis = now - 59 * 60_000L).isUnlocked(now))
        assertFalse(TaskDraft(scannedAtMillis = now - 61 * 60_000L).isUnlocked(now))
    }

    @Test
    fun `jadwal dari web dikenali sebagai hari ini`() {
        assertTrue(ShiftScheduleDoc(dateLabel = "2026-12-21").toDomain("2026-12-21").isToday)
        assertTrue(ShiftScheduleDoc(dateLabel = "21 Des 2026").toDomain("2026-12-21").isToday)
        assertNull(WorkTime.normalizeDateLabel("besok"))
    }

    @Test
    fun `ringkasan petugas hanya memuat petugas aktif`() {
        val users = listOf(
            UserProfileDoc(id = "u1", nama = "Budi", role = "OFFICER", status = "ACTIVE"),
            UserProfileDoc(id = "u2", nama = "Ani", role = "OFFICER", status = "PENDING"),
            UserProfileDoc(id = "u3", nama = "Cici", role = "MANAGER", status = "ACTIVE")
        )
        val att = listOf(AttendanceLogDoc(userId = "u1", dateKey = "2026-12-21", checkInTimeLabel = "06.52 WIB"))
        val logs = listOf(report("cp", "2026-12-21T08:00:00"), report("cp", "2026-12-20T08:00:00"))
        val person = buildPeopleToday(users, att, logs, wib("2026-12-21T09:00:00")).single()
        assertEquals("06.52 WIB", person.checkIn)
        assertEquals(1, person.reportCount)
    }

    @Test
    fun `push dipetakan ke layar yang tepat`() {
        fun parse(type: String) = PushMessage.parse(mapOf("type" to type, "id" to "x", "title" to "T", "body" to "B", "priority" to "URGENT"))
        assertNull(parse("broadcast")!!.route)
        assertTrue(parse("broadcast")!!.notification.isUrgent)
        assertEquals("incidents", parse("incident")!!.route)
        assertEquals("tasks", parse("rejected")!!.route)
        assertEquals("people", parse("new_user")!!.route)
        assertNull(parse("lain"))
        assertNull(PushMessage.parse(emptyMap()))
    }

    @Test
    fun `kode qr otomatis selalu unik`() {
        val first = MonitorViewModel.autoQrCode(Division.CLEANING, "Ruang Rapat 2", emptyList())
        assertEquals("AKS-CLN-RUANG-RAPAT-2-01", first)
        assertEquals("AKS-CLN-RUANG-RAPAT-2-02", MonitorViewModel.autoQrCode(Division.CLEANING, "Ruang Rapat 2", listOf(first)))
    }

    @Test
    fun `peran buatan memakai haknya sendiri dan Supervisor bisa diubah`() {
        val roles = mapOf(
            "danru7" to com.example.data.firebase.RoleDoc("danru7", "Komandan Regu", listOf("monitor", "reports"), field = true),
            "pimpinan" to com.example.data.firebase.RoleDoc("pimpinan", "Pimpinan", listOf("monitor", "recap"))
        )
        fun person(role: String, r: Map<String, com.example.data.firebase.RoleDoc> = roles) =
            com.example.data.firebase.UserProfileDoc(id = "u", role = role, nama = "Budi", divisi = "SECURITY").toDomain(r)
        val danru = person("danru7")
        assertEquals("Komandan Regu", danru.roleName)
        assertTrue(danru.isField && danru.isStaff && danru.can("reports"))
        assertFalse(danru.can("people") || danru.isManager)
        val lead = person("pimpinan")
        assertTrue(lead.isStaff && !lead.isField && !lead.can("reports"))
        assertTrue(person("SUPERVISOR").can("points"))
        val changed = mapOf("SUPERVISOR" to com.example.data.firebase.RoleDoc("SUPERVISOR", "Supervisor", listOf("monitor")))
        assertFalse(person("SUPERVISOR", changed).can("points"))
        // Peran yang sudah dihapus tidak memberi hak apa pun.
        assertTrue(person("hilang").let { it.isField && !it.isStaff })
        assertTrue(person("MANAGER").can("private") && person("OFFICER").permissions.isEmpty())
    }

    @Test
    fun `shift buatan sendiri dikenali dari jam mulainya`() {
        fun kind(name: String, range: String) = com.example.data.ShiftScheduleItem(dayLabel = "", dateLabel = "", timeRange = range, shiftName = name).kind
        assertEquals(com.example.data.ShiftKind.AFTERNOON, kind("Shift Tengah", "12.00 - 20.00 WIB"))
        assertEquals(com.example.data.ShiftKind.NIGHT, kind("Shift Malam", "16.00 - 08.00 WIB"))
        assertEquals(com.example.data.ShiftKind.AFTERNOON, kind("Shift Sore", "16.00 - 00.00 WIB"))
        assertEquals(com.example.data.ShiftKind.NIGHT, kind("Jaga Subuh", "00.00 - 08.00 WIB"))
        assertEquals(com.example.data.ShiftKind.MORNING, kind("Malam Minggu", "08.00 - 16.00 WIB"))
        assertEquals(com.example.data.ShiftKind.OFF, kind("Libur", "Libur"))
    }

    @Test
    fun `tugas yang sudah dikerjakan rekan terkunci, dan pembagian tugas dipatuhi`() {
        val now = wib("2026-12-31T09:00:00")
        val points = listOf(CheckpointDoc(id = "a"), CheckpointDoc(id = "b", assignees = listOf("siti")), CheckpointDoc(id = "c", claimMode = "EACH"), CheckpointDoc(id = "d", frequency = "HOURLY"))
        fun mate(id: String, at: String, status: String = "PENDING") = com.example.data.firebase.TaskStatusDoc(id, "siti", "Siti", status, "08.00 WIB", ts(at))
        fun tasks(vararg team: com.example.data.firebase.TaskStatusDoc, uid: String = "budi") = buildTasks(points, emptyList(), emptyMap(), now, team.toList(), uid).associateBy { it.id }
        val seen = tasks(mate("a", "2026-12-31T08:00:00"), mate("c", "2026-12-31T08:00:00"), mate("d", "2026-12-31T07:30:00"))
        assertEquals(setOf("a", "c", "d"), seen.keys)
        assertEquals("Siti" to com.example.data.TaskStatus.DONE, seen["a"]!!.doneBy to seen["a"]!!.status)
        assertNull(seen["c"]!!.doneBy)
        // Sudah lewat satu jam: titik per jam terbuka lagi.
        assertNull(seen["d"]!!.doneBy)
        assertNull(tasks(mate("a", "2026-12-31T08:00:00", "REJECTED"))["a"]!!.doneBy)
        assertNull(tasks(mate("a", "2026-12-30T08:00:00"))["a"]!!.doneBy)
        // Pekerjaan sendiri bukan kunci dari rekan.
        assertNull(tasks(mate("a", "2026-12-31T08:00:00"), uid = "siti")["a"]!!.doneBy)
        val locked = com.example.ui.screens.checkScan(seen["a"]!!.qrCode.ifBlank { "x" }, listOf(seen["a"]!!.copy(qrCode = "x", title = "Ruang Kepala")))
        assertEquals("Ruang Kepala sudah dikerjakan Siti (08.00 WIB).", (locked as com.example.ui.screens.ScanResult.Refused).message)
    }
}
