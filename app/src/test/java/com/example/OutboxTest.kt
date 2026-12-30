package com.example

import androidx.compose.material3.Surface
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.example.data.Handover
import com.example.data.OutboxItem
import com.example.data.OutboxStore
import com.example.data.OutboxStore.Outcome
import com.example.data.TaskStatus
import com.example.data.firebase.AttendanceLogDoc
import com.example.data.firebase.CheckpointDoc
import com.example.ui.buildTasks
import com.example.ui.screens.HandoverScreen
import com.example.ui.theme.SipantauTheme
import com.example.ui.withQueuedAttendance
import com.example.ui.withQueuedReports
import com.example.utils.GpsTrust
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w400dp-h2400dp")
class OutboxTest {
    @get:Rule val folder = TemporaryFolder()
    @get:Rule val rule = createComposeRule()

    private fun item(id: String, at: Long, completes: Boolean = false, collection: String = "execution_logs", uid: String = "u1") = OutboxItem(
        uid = uid, collection = collection, docId = id, label = id, capturedAt = at, completes = completes, photos = mapOf("afterPhotoRef" to "/data/a.jpg"), folder = "EXECUTIONS",
        fields = mapOf("checkpointId" to "cp", "checklistDone" to 2, "latitude" to -3.7, "resolved" to false, "status" to "CHECKED_OUT", "checkOutTimeLabel" to "15.00 WIB", "dateKey" to "2026-12-30")
    )

    @Test fun `isi kiriman utuh setelah aplikasi dibuka lagi`() {
        OutboxStore(folder.root).add(item("a", 5))
        assertEquals(listOf(item("a", 5)), OutboxStore(folder.root).all())
    }

    @Test fun `dikirim berurutan, berhenti saat internet putus, dan tidak pernah dua kali`() = runBlocking {
        val store = OutboxStore(folder.root)
        store.add(item("a", 1, completes = true)); store.add(item("a", 0)); store.add(item("b", 2)); store.add(item("x", 0, uid = "lain"))
        val sent = mutableListOf<String>()
        store.flush("u1") { if (sent.size == 2) Outcome.Waiting else { sent += it.fileName; Outcome.Sent } }
        assertEquals(listOf(item("a", 0).fileName, item("a", 1, completes = true).fileName), sent)
        assertEquals(setOf("b", "x"), store.all().map { it.docId }.toSet())
        store.flush("u1") { sent += it.fileName; Outcome.Rejected(IllegalStateException()) }
        assertEquals(3, sent.distinct().size)
        assertEquals(listOf("x"), store.all().map { it.docId })
    }

    @Test fun `laporan yang masih di HP membuat tugas tampil selesai`() {
        val now = System.currentTimeMillis()
        val logs = withQueuedReports(emptyList(), listOf(item("r", now)))
        assertEquals(TaskStatus.DONE, buildTasks(listOf(CheckpointDoc(id = "cp", title = "Lobi")), logs, emptyMap(), now).single().status)
        // Sudah sampai di server: tidak ditampilkan dua kali.
        assertEquals(1, withQueuedReports(logs, listOf(item("r", now))).size)
    }

    @Test fun `check-in dan check-out di HP menjadi satu absensi`() {
        val queued = listOf(item("d", 1, collection = "attendance_logs"), item("d", 2, completes = true, collection = "attendance_logs"))
        val out = withQueuedAttendance(emptyList(), queued).single()
        assertEquals("CHECKED_OUT" to "15.00 WIB", out.status to out.checkOutTimeLabel)
        assertEquals("CHECKED_OUT", withQueuedAttendance(listOf(AttendanceLogDoc(id = "d")), queued.drop(1)).single().status)
    }

    @Test fun `lompatan lokasi dan jam yang mustahil dikenali, yang wajar tidak`() {
        val meters = { a: GpsTrust.Spot, b: GpsTrust.Spot -> Math.abs(a.latitude - b.latitude) * 111_000 }
        val home = GpsTrust.Spot(0.0, 0.0, 10f, 0)
        assertTrue(GpsTrust.impossibleJump(home, GpsTrust.Spot(0.1, 0.0, 10f, 30_000), meters))
        assertFalse(GpsTrust.impossibleJump(home, GpsTrust.Spot(0.1, 0.0, 10f, 20 * 60_000), meters))
        assertFalse(GpsTrust.impossibleJump(home, GpsTrust.Spot(0.1, 0.0, 800f, 30_000), meters))
        assertFalse(GpsTrust.impossibleJump(null, home, meters))
        assertTrue(GpsTrust.clockIsWrong(20 * 60_000, 60_000))
        assertFalse(GpsTrust.clockIsWrong(60_000, 120_000))
        assertFalse(GpsTrust.clockIsWrong(0, 20 * 60_000))
    }

    @Test fun `serah terima mengirim barang yang diisi, dan hanya orang lain yang menerima`() {
        var sent: List<String> = emptyList()
        rule.setContent { SipantauTheme { Surface { HandoverScreen("u1", emptyList(), { items, _ -> sent = items; Result.success(Unit) }, { Result.success(Unit) }) {} } } }
        rule.onNodeWithTag("submit").performScrollTo().assertIsNotEnabled()
        rule.onNodeWithTag("count_Kunci ruangan").performTextInput("5")
        rule.onNodeWithTag("submit").performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals(listOf("Kunci ruangan: 5"), sent)
    }

    @Test fun `penerima melihat tombol terima, penyerah tidak`() {
        val open = Handover("h", "u2", "Hendra", listOf("HT: 2"), "", null, 1, 0)
        var received = ""
        rule.setContent { SipantauTheme { Surface { HandoverScreen("u1", listOf(open), { _, _ -> Result.success(Unit) }, { received = it; Result.success(Unit) }) {} } } }
        rule.onNodeWithText("Barang sesuai, saya terima").performClick()
        rule.waitForIdle()
        assertEquals("h", received)
    }
}
