package com.example

import com.example.data.BroadcastNotification
import com.example.data.CheckpointTask
import com.example.data.DeviceBindingGuard
import com.example.data.DeviceBindingStatus
import com.example.data.Division
import com.example.data.LiveGpsReading
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.firebase.BroadcastNotificationDoc
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.StorageUploadHelper
import com.example.data.firebase.UserProfileDoc
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.QrMatcher
import com.example.utils.RoomGeofenceCheck
import com.google.firebase.Timestamp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Date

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

    @Test
    fun `room geofence allows legacy checkpoints and enforces gps radius when coordinates are set`() {
        fun gps(
            permissionGranted: Boolean = true,
            hasFix: Boolean = true,
            mock: Boolean = false,
            lat: Double = -3.719684,
            lng: Double = 102.317756
        ) = LiveGpsReading(
            latitude = lat,
            longitude = lng,
            distanceMeters = 0,
            isInsideGeofence = true,
            isMockDetected = mock,
            hasFix = hasFix,
            sourceLabel = "test",
            isPermissionGranted = permissionGranted
        )

        val legacy = sampleTasks.first()
        val noPermissionGps = gps(permissionGranted = false, hasFix = false)
        assertTrue(QrMatcher.evaluateRoomGeofence(legacy, noPermissionGps) is RoomGeofenceCheck.Allowed)

        val roomWithCoords = CheckpointTask(
            id = "cp_pst",
            qrCode = "CS-PST-01",
            title = "Ruang PST",
            area = "Lantai 1",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "07.00 - 15.00 WIB",
            slaMinutes = 30,
            status = TaskStatus.PENDING,
            latitude = -3.719684,
            longitude = 102.317756,
            radiusMeters = 25
        )

        assertTrue(QrMatcher.evaluateRoomGeofence(roomWithCoords, noPermissionGps) is RoomGeofenceCheck.Blocked)
        assertTrue(QrMatcher.evaluateRoomGeofence(roomWithCoords, gps(mock = true)) is RoomGeofenceCheck.Blocked)
        assertTrue(QrMatcher.evaluateRoomGeofence(roomWithCoords, gps(hasFix = false)) is RoomGeofenceCheck.Blocked)

        val inside = QrMatcher.evaluateRoomGeofence(roomWithCoords, gps(lat = -3.719720, lng = 102.317780))
        assertTrue(inside is RoomGeofenceCheck.Allowed)
        assertTrue((inside as RoomGeofenceCheck.Allowed).distanceMeters!! <= 25)

        val outside = QrMatcher.evaluateRoomGeofence(roomWithCoords, gps(lat = -3.720500, lng = 102.318500))
        assertTrue(outside is RoomGeofenceCheck.Blocked)
        assertTrue((outside as RoomGeofenceCheck.Blocked).distanceMeters!! > 25)
    }

    @Test
    fun `parse coord pair parses valid formats and rejects invalid coordinates`() {
        val commaPair = QrMatcher.parseCoordPair("-3.719684, 102.317756")
        assertNotNull(commaPair)
        assertEquals(-3.719684, commaPair!!.first, 0.000001)
        assertEquals(102.317756, commaPair.second, 0.000001)

        val spacePair = QrMatcher.parseCoordPair("-3.719684   102.317756")
        assertNotNull(spacePair)
        assertNotNull(QrMatcher.parseCoordPair("-3.719684;102.317756"))

        assertNull(QrMatcher.parseCoordPair("0, 0"))
        assertNull(QrMatcher.parseCoordPair("95.0, 102.317756"))
        assertNull(QrMatcher.parseCoordPair("-3.719684, 200.0"))
        assertNull(QrMatcher.parseCoordPair("-3.719684"))
    }

    @Test
    fun `device binding guard auto-pairs blank ids and blocks mismatched officers only`() {
        val unboundOfficer = UserProfileDoc(id = "u1", nama = "Budi", role = "OFFICER", deviceId = "").toDomain()
        val placeholderOfficer = UserProfileDoc(id = "u2", nama = "Cici", role = "OFFICER", deviceId = "ANDROID").toDomain()
        val boundOfficer = UserProfileDoc(id = "u3", nama = "Deni", role = "OFFICER", deviceId = "DEV-ABC-123").toDomain()
        val boundSupervisor = UserProfileDoc(id = "u4", nama = "Ani", role = "SUPERVISOR", deviceId = "DEV-SUP-001").toDomain()
        val boundManager = UserProfileDoc(id = "u5", nama = "Rian", role = "MANAGER", deviceId = "DEV-MGR-001").toDomain()

        assertEquals(DeviceBindingStatus.UNBOUND_NEEDS_PAIRING, DeviceBindingGuard.evaluate(unboundOfficer, "DEV-NEW"))
        assertEquals(DeviceBindingStatus.UNBOUND_NEEDS_PAIRING, DeviceBindingGuard.evaluate(placeholderOfficer, "DEV-NEW"))
        assertEquals(DeviceBindingStatus.MATCHED, DeviceBindingGuard.evaluate(boundOfficer, "dev-abc-123"))
        assertEquals(DeviceBindingStatus.MISMATCH_BLOCKED, DeviceBindingGuard.evaluate(boundOfficer, "DEV-OTHER"))
        assertEquals(DeviceBindingStatus.MATCHED, DeviceBindingGuard.evaluate(boundSupervisor, "DEV-OTHER"))
        assertEquals(DeviceBindingStatus.MATCHED, DeviceBindingGuard.evaluate(boundManager, "DEV-OTHER"))
    }

    @Test
    fun `broadcast notification filters target divisions correctly`() {
        fun notif(id: String, targetDivision: String, priority: String = "NORMAL") = BroadcastNotification(
            id = id,
            title = "Pengumuman",
            body = "Isi pesan",
            targetDivision = targetDivision,
            priority = priority,
            senderName = "Manajer",
            senderRole = "MANAGER",
            sentAtLabel = "08:00 WIB",
            createdAtMillis = 1000L
        )

        val all = notif("n1", "ALL")
        val cleaningOnly = notif("n2", "CLEANING")
        val securityOnly = notif("n3", "SECURITY", "URGENT")

        assertTrue(all.matchesDivision(Division.CLEANING))
        assertTrue(all.matchesDivision(Division.SECURITY))
        assertTrue(cleaningOnly.matchesDivision(Division.CLEANING))
        assertFalse(cleaningOnly.matchesDivision(Division.SECURITY))
        assertFalse(securityOnly.matchesDivision(Division.CLEANING))
        assertTrue(securityOnly.matchesDivision(Division.SECURITY))
        assertTrue(securityOnly.isUrgent)
        assertFalse(all.isUrgent)
    }

    @Test
    fun `broadcast delivery filter skips old items on baseline and deduplicates delivered ids`() {
        val now = 1_700_000_000_000L
        val oldItem = BroadcastNotification(
            id = "old_1",
            title = "Lama",
            body = "Kemarin",
            targetDivision = "ALL",
            priority = "NORMAL",
            senderName = "Admin",
            senderRole = "MANAGER",
            sentAtLabel = "Kemarin",
            createdAtMillis = now - (30L * 60L * 60L * 1000L)
        )
        val recentItem = BroadcastNotification(
            id = "recent_1",
            title = "Baru",
            body = "5 menit lalu",
            targetDivision = "ALL",
            priority = "URGENT",
            senderName = "Admin",
            senderRole = "SUPERVISOR",
            sentAtLabel = "Baru saja",
            createdAtMillis = now - (5L * 60L * 1000L)
        )

        // Fresh install (hasBaselined = false): hanya kirim yang <= 24 jam
        val initial = BroadcastNotificationHelper.filterNewToDeliver(
            items = listOf(oldItem, recentItem),
            alreadyDeliveredIds = emptySet(),
            hasBaselined = false,
            nowMillis = now
        )
        assertEquals(listOf("recent_1"), initial.map { it.id })

        // Setelah baseline: id yang belum pernah terkirim akan dikirim, yang sudah terkirim dilewati
        val subsequent = BroadcastNotificationHelper.filterNewToDeliver(
            items = listOf(oldItem, recentItem),
            alreadyDeliveredIds = setOf("recent_1"),
            hasBaselined = true,
            nowMillis = now
        )
        assertEquals(listOf("old_1"), subsequent.map { it.id })
    }

    // Regresi: broadcast dari web selalu punya createdAt (serverTimestamp).
    @Test
    fun `broadcast doc with server timestamp maps to domain`() {
        val item = BroadcastNotificationDoc(
            id = "b1",
            title = "Apel pagi",
            body = "Kumpul di lobi",
            createdAt = Timestamp(Date(0L))
        ).toDomain()

        assertEquals(0L, item.createdAtMillis)
        assertTrue(item.sentAtLabel, item.sentAtLabel.endsWith(" WIB"))
    }
}
