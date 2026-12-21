package com.example

import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.StorageUploadHelper
import com.example.data.firebase.UserProfileDoc
import com.example.utils.QrMatcher
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SyncAndQrUnitTest {

    private val sampleTasks = listOf(
        CheckpointTask(
            id = "cp_lobby_01",
            qrCode = "QR-LOBBY-01",
            title = "Lobi Utama",
            area = "Lantai 1",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "07.00 - 15.00 WIB",
            slaMinutes = 30,
            status = TaskStatus.PENDING
        ),
        CheckpointTask(
            id = "cp_gate_02",
            qrCode = "SEC-GERBANG-02",
            title = "Gerbang Utama",
            area = "Halaman Depan",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "24 Jam",
            slaMinutes = 15,
            status = TaskStatus.PENDING
        )
    )

    @Test
    fun `qr matcher matches raw code, lowercase, whitespace, and scheme prefix`() {
        assertEquals("cp_lobby_01", QrMatcher.findMatchingCheckpoint("QR-LOBBY-01", sampleTasks)?.id)
        assertEquals("cp_lobby_01", QrMatcher.findMatchingCheckpoint("  qr-lobby-01  ", sampleTasks)?.id)
        assertEquals("cp_gate_02", QrMatcher.findMatchingCheckpoint("terabenteng://cp/sec-gerbang-02", sampleTasks)?.id)
        assertEquals("cp_lobby_01", QrMatcher.findMatchingCheckpoint("cp_lobby_01", sampleTasks)?.id)
        assertNull(QrMatcher.findMatchingCheckpoint("QR-TIDAK-TERDAFTAR", sampleTasks))
        assertNull(QrMatcher.findMatchingCheckpoint("   ", sampleTasks))
    }

    @Test
    fun `checkpoint doc preserves supervisor rejectionReason separately from officer summary`() {
        val cp = CheckpointDoc(
            id = "cp_toilet",
            qrCode = "QR-TOILET-01",
            title = "Toilet Lantai 1",
            area = "Sayap Barat",
            division = "CLEANING",
            checklistItems = listOf("Pel lantai", "Isi sabun")
        )
        val rejectedLog = ExecutionLogDoc(
            id = "log_1",
            checkpointId = "cp_toilet",
            summary = "Sudah dibersihkan pagi ini.",
            verificationStatus = "REJECTED",
            verifiedBy = "sup_uid_123",
            verifiedAt = "2026-12-21T08:30:00Z",
            rejectionReason = "Minta Perbaikan: sudut dekat wastafel masih basah",
            afterPhotoRef = "executions/u1/2026-12-21/proof.jpg"
        )

        val mapped = cp.toDomain(completedTodayLog = rejectedLog)
        assertEquals(TaskStatus.REJECTED, mapped.status)
        assertEquals("Sudah dibersihkan pagi ini.", mapped.note)
        assertEquals("Minta Perbaikan: sudut dekat wastafel masih basah", mapped.rejectionReason)
        assertEquals("sup_uid_123", mapped.verifiedBy)
        assertEquals("2026-12-21T08:30:00Z", mapped.verifiedAt)
        assertEquals("executions/u1/2026-12-21/proof.jpg", mapped.afterPhotoPath)
        assertNotNull(mapped.rejectionReason)
    }

    @Test
    fun `user profile role controls checkpoint management permission`() {
        val officer = UserProfileDoc(id = "u1", nama = "Budi", role = "OFFICER").toDomain()
        val supervisor = UserProfileDoc(id = "u2", nama = "Ani", role = "SUPERVISOR").toDomain()
        val manager = UserProfileDoc(id = "u3", nama = "Rian", role = "MANAGER").toDomain()

        assertFalse(officer.canManageCheckpoints)
        assertTrue(supervisor.canManageCheckpoints)
        assertTrue(manager.canManageCheckpoints)
    }

    @Test
    fun `storage upload helper distinguishes remote storage refs from local paths`() {
        assertTrue(StorageUploadHelper.isRemoteReference("executions/u1/2026-12-21/proof.jpg"))
        assertTrue(StorageUploadHelper.isRemoteReference("attendance/u1/2026-12-21/selfie.jpg"))
        assertTrue(StorageUploadHelper.isRemoteReference("guests/u1/ktp.jpg"))
        assertTrue(StorageUploadHelper.isRemoteReference("incidents/u1/sos.jpg"))
        assertTrue(StorageUploadHelper.isRemoteReference("https://firebasestorage.googleapis.com/v0/b/test"))
        assertFalse(StorageUploadHelper.isRemoteReference("/data/user/0/com.aistudio/files/evidence/proof.jpg"))
        assertTrue(StorageUploadHelper.isLocalFilePath("/data/user/0/com.aistudio/files/evidence/proof.jpg"))
    }

    @Test
    fun `checkpoint doc maps optional room coordinates and scan radius`() {
        val withCoords = CheckpointDoc(
            id = "cp_pst",
            qrCode = "BPS-CLN-RUANG-PST-01",
            title = "Ruang PST",
            area = "Lantai 1",
            division = "CLEANING",
            latitude = -3.719684,
            longitude = 102.317756,
            radiusMeters = 25L
        ).toDomain()
        assertTrue(withCoords.hasCoordinates)
        assertEquals(-3.719684, withCoords.latitude!!, 0.000001)
        assertEquals(102.317756, withCoords.longitude!!, 0.000001)
        assertEquals(25, withCoords.radiusMeters)

        val withoutCoords = CheckpointDoc(
            id = "cp_old",
            qrCode = "QR-OLD-01",
            title = "Koridor Lama",
            area = "Lantai 1",
            division = "CLEANING"
        ).toDomain()
        assertFalse(withoutCoords.hasCoordinates)
        assertNull(withoutCoords.radiusMeters)
    }
}
