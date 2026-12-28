package com.example

import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.onAllNodesWithText
import com.example.ui.screens.LoginScreen
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import org.junit.Before
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.Notice
import com.example.data.NoticeKind
import com.example.ui.screens.GuestListScreen
import com.example.ui.screens.NotificationScreen
import androidx.compose.ui.test.onNodeWithContentDescription
import com.example.data.LiveGpsReading
import com.example.data.ShiftScheduleItem
import com.example.ui.screens.CheckInScreen
import com.example.ui.screens.DaySummary
import com.example.ui.screens.ScheduleScreen
import com.example.ui.components.OpeningScreen
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.foundation.layout.width
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.example.data.AttendanceState
import com.example.data.ChecklistItem
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.WorkTime
import com.example.ui.screens.OfficerHomeScreen
import com.example.ui.screens.ProfileScreen
import com.example.ui.screens.ReportIncidentScreen
import com.example.ui.screens.StaffHomeScreen
import com.example.ui.screens.StaffIncidentsScreen
import com.example.ui.screens.StaffPeopleScreen
import com.example.ui.screens.StaffReportsScreen
import com.example.ui.screens.TaskDetailScreen
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w400dp-h2400dp")
class ScreenFlowTest {
    @get:Rule
    val rule = createComposeRule()

    /** Pustaka gambar Robolectric harus dimuat dari jalur utama sebelum peta dan foto memakainya di latar. */
    @Before
    fun loadGraphics() {
        val png = ByteArrayOutputStream().also { Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.PNG, 100, it) }
        BitmapFactory.decodeByteArray(png.toByteArray(), 0, png.size())
    }

    private fun show(content: @Composable () -> Unit) =
        rule.setContent { SipantauTheme { Surface(color = MaterialTheme.colorScheme.background, content = content) } }

    private fun user(division: Division = Division.CLEANING, role: String = "OFFICER", status: String = "ACTIVE") = UserProfile(
        userId = "u1", nip = "CS-1", name = "Budi Santoso", division = division, role = role, roleLabel = "Petugas",
        siteName = "BPS", shiftCode = "Pagi", shiftTimeRange = "07-15", zoneName = "Lantai 1", supervisorName = "Dewi",
        statusLabel = "Aktif", status = status
    )

    private fun task(division: Division = Division.CLEANING, proof: ProofMode = ProofMode.AFTER_ONLY, checked: Boolean = false, photo: String? = null) =
        CheckpointTask(
            id = "t1", qrCode = "QR", title = "Lobby", area = "Lantai 1", division = division, frequency = TaskFrequency.DAILY,
            scheduleWindow = "", slaMinutes = 30, status = TaskStatus.PENDING, proofMode = proof, afterPhotoPath = photo,
            checklist = listOf(ChecklistItem("c1", "Sapu lantai", checked))
        )

    @Test
    fun `petugas security juga bisa absen masuk dan pulang`() {
        var checkIn = 0
        var checkOut = 0
        var attendance by mutableStateOf(AttendanceState())
        show {
            OfficerHomeScreen(user(Division.SECURITY), attendance, listOf(task(Division.SECURITY)), { checkIn++ }, { checkOut++ }, {}, {}, {})
        }
        rule.onNodeWithTag("check_in").performClick()
        assertEquals(1, checkIn)
        attendance = AttendanceState(docId = "a", isCheckedIn = true, checkInTime = "06.50 WIB")
        rule.onNodeWithTag("attendance_card").performClick()
        assertEquals(1, checkOut)
    }

    @Test
    fun `absen pulang mengingatkan tugas yang belum selesai dan butuh swafoto`() {
        val gps = LiveGpsReading(-3.7, 102.3, 12, true, false, true, "", true, 5f)
        show {
            CheckInScreen(gps, null, {}, { null }, { Result.success(Unit) }, {}, {}, DaySummary("Budi (CS-1)", "Shift Pagi", listOf(task(), task().copy(id = "t2", status = TaskStatus.DONE))))
        }
        rule.onNodeWithText("1 dari 2 tugas (50%)").assertExists()
        rule.onNodeWithText("Belum selesai: Lobby").assertExists()
        rule.onNodeWithTag("submit").assertIsNotEnabled()
    }

    @Test
    fun `kalender menampilkan shift pada tanggal yang dipilih`() {
        val today = WorkTime.dateKey()
        show { ScheduleScreen(user(), listOf(ShiftScheduleItem("a", "", today, "23.00 - 07.00 WIB", "Shift Malam", true, today)), {}) }
        rule.onNodeWithText("Shift Malam").assertExists()
        rule.onNodeWithContentDescription("Bulan berikutnya").performClick()
        rule.onNodeWithText("Belum ada jadwal").assertExists()
    }

    @Test
    fun `tugas terkunci sebelum qr dipindai`() {
        var scan = 0
        show { TaskDetailScreen(task(), unlocked = false, null, { scan++ }, {}, { _, _ -> }, { Result.success(Unit) }, {}) }
        rule.onNodeWithTag("submit").assertDoesNotExist()
        rule.onNodeWithTag("task_scan").performClick()
        assertEquals(1, scan)
    }

    @Test
    fun `laporan butuh foto dan checklist atau alasan`() {
        var current by mutableStateOf(task())
        var sent: String? = null
        show { TaskDetailScreen(current, unlocked = true, null, {}, {}, { _, _ -> }, { sent = it; Result.success(Unit) }, {}) }
        rule.onNodeWithTag("submit").assertIsNotEnabled()
        current = task(photo = "/data/x.jpg")
        rule.onNodeWithTag("submit").assertIsNotEnabled()
        rule.onNode(hasSetTextAction()).performTextInput("Keran bocor")
        rule.onNodeWithTag("submit").assertIsEnabled().performClick()
        rule.onNodeWithText("Kirim Laporan Kegiatan").assertExists()
        assertEquals(null, sent)
        rule.onNodeWithTag("submit").performClick()
        rule.waitForIdle()
        assertEquals("Keran bocor", sent)
    }

    @Test
    fun `patroli dengan gangguan wajib diberi catatan`() {
        var sent: String? = null
        show { TaskDetailScreen(task(Division.SECURITY, checked = true, photo = "/data/x.jpg"), true, null, {}, {}, { _, _ -> }, { sent = it; Result.success(Unit) }, {}) }
        rule.onNodeWithTag("submit").assertIsEnabled()
        rule.onNodeWithText("Ada gangguan").performClick()
        rule.onNodeWithTag("submit").assertIsNotEnabled()
        rule.onNode(hasSetTextAction()).performTextInput("Pagar rusak")
        rule.onNodeWithTag("submit").performClick()
        rule.onNodeWithText("Kondisi: Ada gangguan").assertExists()
        rule.onNodeWithTag("submit").performClick()
        rule.waitForIdle()
        assertEquals("Ada gangguan. Pagar rusak", sent)
    }

    @Test
    fun `gagal kirim menampilkan pesan dan tombol tetap bisa ditekan`() {
        show {
            TaskDetailScreen(task(checked = true, photo = "/data/x.jpg"), true, null, {}, {}, { _, _ -> }, { Result.failure(IllegalStateException("Tidak ada internet.")) }, {})
        }
        rule.onNodeWithTag("submit").performClick()
        rule.onNodeWithTag("submit").performClick()
        rule.onNodeWithText("Tidak ada internet.").assertExists()
        rule.onNodeWithTag("submit").assertIsEnabled()
    }

    @Test
    fun `laporan darurat cukup dengan lokasi`() {
        var sent: IncidentPriority? = null
        show { ReportIncidentScreen(emptyList(), null, { _, _ -> null }, { _, _, p, _, _ -> sent = p; Result.success(Unit) }, {}) }
        rule.onNode(hasSetTextAction() and hasText("Lokasi")).performTextInput("Gudang")
        rule.onNodeWithTag("submit").assertIsNotEnabled()
        rule.onNodeWithText("Darurat").performClick()
        rule.onNodeWithTag("submit").assertIsEnabled().performClick()
        rule.waitForIdle()
        assertEquals(IncidentPriority.SOS, sent)
    }

    @Test
    fun `pengawas menerima atau meminta ulang laporan`() {
        val log = ExecutionLogItem(
            id = "e1", dateLabel = "", timeLabel = "08.10 WIB", qrCode = "QR", locationName = "Lobby", division = Division.CLEANING,
            summary = "", checklistDone = 1, checklistTotal = 1, verificationStatus = VerificationStatus.PENDING,
            userName = "Budi", dateKey = WorkTime.dateKey()
        )
        var accepted = 0
        var reason: String? = null
        show { StaffReportsScreen(listOf(log), { accepted++; Result.success(Unit) }, { _, r -> reason = r; Result.success(Unit) }, {}) }
        rule.onNodeWithText("Lobby").performClick()
        rule.onNodeWithTag("accept").performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals(1, accepted)
        rule.onNodeWithText("Lobby").performClick()
        rule.onNodeWithTag("ask_again").performScrollTo().performClick()
        rule.onNodeWithTag("send_reason").assertIsNotEnabled()
        rule.onNodeWithText("Area belum bersih").performScrollTo().performClick()
        rule.onNodeWithTag("send_reason").performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals("Area belum bersih", reason)
    }

    @Test
    fun `hanya manajer yang melihat persetujuan akun`() {
        var manager by mutableStateOf(false)
        var status: String? = null
        show { StaffPeopleScreen(manager, emptyList(), listOf(user(status = "PENDING")), emptyList(), { _, s -> status = s; Result.success(Unit) }, { Result.success(Unit) }, {}) }
        rule.onNodeWithTag("approve_u1").assertDoesNotExist()
        manager = true
        rule.onNodeWithTag("approve_u1").performClick()
        rule.waitForIdle()
        assertEquals("ACTIVE", status)
    }

    @Test
    fun `menutup kejadian minta konfirmasi`() {
        var resolved = 0
        show {
            StaffIncidentsScreen(listOf(IncidentTicket("i1", "Kebakaran", "Gudang", IncidentPriority.SOS, "", "")), { resolved++; Result.success(Unit) }, {})
        }
        rule.onNodeWithTag("resolve_i1").performClick()
        assertEquals(0, resolved)
        rule.onNodeWithText("Ya, selesai").performClick()
        rule.waitForIdle()
        assertTrue(resolved == 1)
    }

    @Test
    fun `ketuk laporan terbaru di beranda staf membuka laporan tersebut`() {
        val log = ExecutionLogItem(
            id = "e99", dateLabel = "", timeLabel = "09.15 WIB", qrCode = "QR", locationName = "Ruang Rapat", division = Division.CLEANING,
            summary = "", checklistDone = 2, checklistTotal = 2, verificationStatus = VerificationStatus.PENDING,
            userName = "Budi", dateKey = WorkTime.dateKey()
        )
        var opened: ExecutionLogItem? = null
        show {
            StaffHomeScreen(
                user = user(role = "MANAGER"),
                people = emptyList(),
                progress = 1 to 2,
                reports = listOf(log),
                incidents = emptyList(),
                waitingAccounts = 0,
                onOpenReports = {},
                onOpenPeople = {},
                onOpenIncidents = {},
                onAnnounce = {},
                onOpenReport = { opened = it }
            )
        }
        rule.onNodeWithText("Ruang Rapat").performClick()
        assertEquals("e99", opened?.id)
    }

    @Test
    fun `initialReportId langsung membuka detail laporan`() {
        val log = ExecutionLogItem(
            id = "e42", dateLabel = "", timeLabel = "10.00 WIB", qrCode = "QR", locationName = "Mushola", division = Division.CLEANING,
            summary = "Sudah rapi", checklistDone = 1, checklistTotal = 1, verificationStatus = VerificationStatus.APPROVED,
            userName = "Sari", dateKey = WorkTime.dateKey()
        )
        var consumed = 0
        show {
            StaffReportsScreen(
                reports = listOf(log),
                onAccept = { Result.success(Unit) },
                onAskAgain = { _, _ -> Result.success(Unit) },
                onMessage = {},
                initialReportId = "e42",
                onConsumeInitialReportId = { consumed++ }
            )
        }
        rule.waitForIdle()
        assertEquals(1, consumed)
        rule.onNodeWithText("Sudah rapi").assertExists()
    }

    @Test
    fun `ketuk baris tampilan gelap mengubah tema`() {
        var mode by mutableStateOf(ThemeMode.LIGHT)
        show {
            ProfileScreen(
                user = user(),
                links = emptyList(),
                themeMode = mode,
                onToggleTheme = { mode = it },
                onLogout = {}
            )
        }
        rule.onNodeWithText("Tampilan gelap").performClick()
        assertEquals(ThemeMode.DARK, mode)
    }

    /** Jadwal SOP yang panjang pernah menjepit nama titik sampai tinggal satu huruf. */
    private fun titleKeepsRoom(division: Division, home: Boolean) {
        val long = task(division).copy(title = "Pos Jaga Gerbang Utama", scheduleWindow = "Per 1 jam • Malam (19.00 - 07.00 WIB)")
        show {
            androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.width(360.dp)) {
                if (home) OfficerHomeScreen(user(division), AttendanceState(), listOf(long), {}, {}, {}, {}, {})
                else com.example.ui.screens.TaskListScreen(listOf(long), false, user(division)) {}
            }
        }
        val title = rule.onNodeWithText("Pos Jaga Gerbang Utama", substring = true, useUnmergedTree = true).fetchSemanticsNode().size.width
        assertTrue("lebar nama $title", title >= with(rule.density) { 90.dp.roundToPx() })
        rule.onNodeWithText("19.00 - 07.00", substring = true, useUnmergedTree = true).assertExists()
    }

    @Test @GraphicsMode(GraphicsMode.Mode.NATIVE) fun `nama titik patroli tidak terjepit jadwal di beranda`() = titleKeepsRoom(Division.SECURITY, home = true)
    @Test @GraphicsMode(GraphicsMode.Mode.NATIVE) fun `nama titik patroli tidak terjepit jadwal di daftar`() = titleKeepsRoom(Division.SECURITY, home = false)
    @Test @GraphicsMode(GraphicsMode.Mode.NATIVE) fun `nama tugas tidak terjepit jadwal di beranda`() = titleKeepsRoom(Division.CLEANING, home = true)
    @Test @GraphicsMode(GraphicsMode.Mode.NATIVE) fun `nama tugas tidak terjepit jadwal di daftar`() = titleKeepsRoom(Division.CLEANING, home = false)

    @Test
    fun `beranda petugas tanpa sapaan`() {
        show {
            OfficerHomeScreen(user(), AttendanceState(), listOf(task()), {}, {}, {}, {}, {})
        }
        rule.onNodeWithText("Selamat pagi", substring = true).assertDoesNotExist()
        rule.onNodeWithText("Selamat siang", substring = true).assertDoesNotExist()
        rule.onNodeWithText("Selamat sore", substring = true).assertDoesNotExist()
        rule.onNodeWithText("Selamat malam", substring = true).assertDoesNotExist()
    }

    @Test
    fun `selama memuat beranda tidak menulis belum absen`() {
        var loading by mutableStateOf(true)
        show { OfficerHomeScreen(user(), AttendanceState(), emptyList(), {}, {}, {}, {}, {}, loading = loading) }
        rule.onNodeWithTag("check_in").assertDoesNotExist()
        rule.onNodeWithText("Belum ada tugas").assertDoesNotExist()
        loading = false
        rule.waitForIdle()
        rule.onNodeWithTag("check_in").assertExists()
    }

    @Test
    fun `animasi pembuka selesai sendiri`() {
        var done = false
        rule.mainClock.autoAdvance = false
        show { OpeningScreen { done = true } }
        rule.mainClock.advanceTimeBy(1_200)
        assertTrue(done)
    }

    @Test
    fun `cleaning dan security sama-sama melihat perannya dan bisa melaporkan kejadian`() {
        var division by mutableStateOf(Division.CLEANING)
        var reported = 0
        show { OfficerHomeScreen(user(division), AttendanceState(), listOf(task(division)), {}, {}, {}, {}, { reported++ }) }
        listOf(Division.CLEANING to "Cleaning Service", Division.SECURITY to "Security").forEachIndexed { i, (d, role) ->
            division = d
            rule.waitForIdle()
            rule.onNodeWithText(role).assertExists()
            rule.onNodeWithTag("report_incident").performClick()
            assertEquals(i + 1, reported)
        }
    }

    @Test
    fun `logbook menyaring menurut tanggal, nama, dan status`() {
        val now = System.currentTimeMillis()
        val guests = listOf(
            GuestLogEntry("1", "Andi", "Dinas Kominfo", "T1", "09.10 WIB", null, GuestStatus.INSIDE, createdAtMillis = now),
            GuestLogEntry("2", "Rina", "BPS Provinsi", "T2", "08.05 WIB", "10.20 WIB", GuestStatus.OUT, createdAtMillis = now),
            GuestLogEntry("3", "Dedi", "Mitra", "T3", "08.00 WIB", null, GuestStatus.INSIDE, createdAtMillis = now - 2 * 86_400_000L)
        )
        var out: String? = null
        show { GuestListScreen(guests, {}, { out = it.id }) }
        rule.onNodeWithText("Andi").assertExists()
        rule.onNodeWithText("Dedi").assertDoesNotExist()
        rule.onNodeWithText("1 tamu dari hari sebelumnya belum dicatat keluar").performClick()
        rule.onNodeWithText("Dedi").assertExists()
        rule.onNodeWithText("Rina").assertDoesNotExist()
        rule.onNode(hasSetTextAction()).performTextInput("kominfo")
        rule.onNodeWithText("Dedi").assertDoesNotExist()
        rule.onNodeWithText("Andi").performClick()
        rule.onNodeWithTag("guest_out").performClick()
        assertEquals("1", out)
    }

    @Test
    fun `notifikasi dipilah per jenis dan membuka tugasnya`() {
        var opened: Notice? = null
        val notices = listOf(
            Notice("a", NoticeKind.APPROVED, "Pekerjaan Disetujui", "Lobby", 1, "t1"),
            Notice("b", NoticeKind.ANNOUNCEMENT, "Rapat", "Kumpul di lobi", 2)
        )
        show { NotificationScreen(notices, true, {}, {}, { opened = it }) }
        rule.onNodeWithText("Verifikasi (1)").performClick()
        rule.onNodeWithText("Rapat").assertDoesNotExist()
        rule.onNodeWithText("Pekerjaan Disetujui").performClick()
        assertEquals("t1", opened?.target)
    }

    @Test
    fun `kartu hijau membuka absensi, dan menjelang akhir shift langsung ke check-out`() {
        val day = WorkTime.dateKey()
        fun shift(range: String) = ShiftScheduleItem("a", "", day, range, "Shift Pagi", true, day)
        val now = System.currentTimeMillis()
        fun clock(ms: Long) = WorkTime.timeLabel(ms).removeSuffix(" WIB")
        var opened = 0
        var left = 0
        var current by mutableStateOf(shift("${clock(now - 3_600_000)} - ${clock(now + 3 * 3_600_000)}"))
        show { OfficerHomeScreen(user(), AttendanceState("a", true, "06.50 WIB"), listOf(task()), { opened++ }, { left++ }, {}, {}, {}, shift = current) }
        rule.onNodeWithText("Check-in Berhasil").performClick()
        assertEquals(1 to 0, opened to left)
        current = shift("Tanpa jam")
        rule.onNodeWithTag("attendance_card").performClick()
        assertEquals(1 to 1, opened to left)
    }

    @Test
    fun `tamu yang di dalam bisa ditolak dan masuk hitungan`() {
        var status by mutableStateOf(GuestStatus.INSIDE)
        show {
            GuestListScreen(listOf(GuestLogEntry("1", "Andi", "Dinas", "T1", "09.10 WIB", null, status, phone = "0812", createdAtMillis = System.currentTimeMillis())), {}, {}, onReject = { status = GuestStatus.REJECTED })
        }
        rule.onNodeWithText("0812").assertExists()
        rule.onNodeWithText("Andi").performClick()
        rule.onNodeWithTag("guest_reject").performClick()
        rule.waitForIdle()
        assertEquals(GuestStatus.REJECTED, status)
        assertEquals(2, rule.onAllNodesWithText("Ditolak").fetchSemanticsNodes().size)
    }

    @Test
    fun `masuk dengan id dan kata sandi`() {
        var sent: Pair<String, String>? = null
        var error by mutableStateOf<String?>(null)
        show { LoginScreen(false, error, {}, { error = it }, { error = null }, { id, pw -> sent = id to pw; "ID atau kata sandi salah." }) }
        rule.onNodeWithTag("password_login").performScrollTo().performClick()
        rule.onNodeWithText("Isi ID petugas dan kata sandi dulu.").assertExists()
        assertEquals(null, sent)
        rule.onNodeWithTag("login_id").performTextInput("CS-017")
        rule.onNodeWithTag("login_password").performTextInput("rahasia123")
        rule.onNodeWithTag("password_login").performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals("CS-017" to "rahasia123", sent)
        rule.onNodeWithText("ID atau kata sandi salah.").assertExists()
        rule.onNodeWithTag("google_sign_in_button").assertExists()
    }

    @Test
    fun `setelah laporan terkirim layar kembali walau tugas sudah berubah selesai`() {
        var current by mutableStateOf(task(checked = true, photo = "/data/x.jpg"))
        var unlocked by mutableStateOf(true)
        var back = 0
        show {
            TaskDetailScreen(current, unlocked, null, {}, {}, { _, _ -> }, {
                current = current.copy(status = TaskStatus.DONE)
                unlocked = false
                kotlinx.coroutines.delay(50)
                Result.success(Unit)
            }, { back++ })
        }
        rule.onNodeWithTag("submit").performClick()
        rule.onNodeWithTag("submit").performClick()
        rule.waitUntil(3_000) { back == 1 }
    }

    @Test
    fun `menarik layar ke bawah mengambil ulang data`() {
        var count = 0
        show {
            androidx.compose.runtime.CompositionLocalProvider(com.example.ui.components.LocalChrome provides com.example.ui.components.Chrome(onRefresh = { count++ })) {
                com.example.ui.screens.Page { item { androidx.compose.material3.Text("Isi halaman") } }
            }
        }
        rule.onNodeWithTag("refresh").performTouchInput { swipeDown(startY = top + 10f, endY = bottom - 10f, durationMillis = 400) }
        rule.waitForIdle()
        assertEquals(1, count)
        rule.onNodeWithText("Isi halaman").assertExists()
    }
}
