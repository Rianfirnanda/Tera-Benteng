package com.example.data.local

import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.OfficeConfig
import com.example.data.ShiftScheduleItem
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.VerificationStatus
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SecurityLocalRepository(private val dao: SipantauDao) {

    val securityPatrolsFlow: Flow<List<CheckpointTask>> = dao.observeSecurityPatrols()
        .map { list -> list.map { it.toDomain() } }

    val guestLogsFlow: Flow<List<GuestLogEntry>> = dao.observeGuestLogs()
        .map { list -> list.map { it.toDomain() } }

    val incidentTicketsFlow: Flow<List<IncidentTicket>> = dao.observeIncidentTickets()
        .map { list -> list.map { it.toDomain() } }

    val securityAttendanceFlow: Flow<AttendanceState> = dao.observeAttendance(SECURITY_ATT_ID)
        .map { entity -> entity?.toDomain() ?: defaultSecurityAttendance() }

    val shiftSchedules: List<ShiftScheduleItem> = listOf(
        ShiftScheduleItem("Hari ini", "Minggu, 20 Des 2026", "07.00–15.00 WIB", "Shift Pagi • Pos Utama", true),
        ShiftScheduleItem("Senin", "21 Des 2026", "15.00–23.00 WIB", "Shift Siang • Tim B"),
        ShiftScheduleItem("Selasa", "22 Des 2026", "23.00–07.00 WIB", "Shift Malam • Tim C"),
        ShiftScheduleItem("Rabu", "23 Des 2026", "07.00–15.00 WIB", "Shift Pagi • Pos Utama"),
        ShiftScheduleItem("Kamis", "24 Des 2026", "Libur", "Rotasi istirahat"),
        ShiftScheduleItem("Jumat", "25 Des 2026", "15.00–23.00 WIB", "Shift Siang • Tim B")
    )

    suspend fun ensureSeedData() {
        if (dao.countSecurityPatrols() == 0) {
            dao.insertSecurityPatrols(initialPatrolEntities())
        }
        if (dao.countGuestLogs() == 0) {
            dao.insertGuestLogs(initialGuestEntities())
        }
        if (dao.countIncidentTickets() == 0) {
            dao.insertIncidentTickets(initialIncidentEntities())
        }
        if (dao.observeAttendanceOnceExists().not()) {
            dao.upsertAttendance(
                AttendanceEntity(
                    id = SECURITY_ATT_ID,
                    divisionName = Division.SECURITY.name,
                    isCheckedIn = true,
                    checkInTime = "06.51 WIB",
                    dateLabel = currentDateLabel(),
                    gpsDistanceMeters = 8,
                    isInsideGeofence = true,
                    isMockLocationClean = true,
                    latitude = OfficeConfig.OFFICE_LAT,
                    longitude = OfficeConfig.OFFICE_LNG,
                    selfiePhotoPath = null,
                    updatedAtMillis = System.currentTimeMillis()
                )
            )
        }
    }

    private suspend fun SipantauDao.observeAttendanceOnceExists(): Boolean {
        return countAttendance() >= 2
    }

    suspend fun toggleSecurityCheckIn(currentlyCheckedIn: Boolean) {
        val nowWib = currentTimeWib()
        dao.upsertAttendance(
            AttendanceEntity(
                id = SECURITY_ATT_ID,
                divisionName = Division.SECURITY.name,
                isCheckedIn = !currentlyCheckedIn,
                checkInTime = if (!currentlyCheckedIn) nowWib else null,
                dateLabel = currentDateLabel(),
                gpsDistanceMeters = 8,
                isInsideGeofence = true,
                isMockLocationClean = true,
                latitude = OfficeConfig.OFFICE_LAT,
                longitude = OfficeConfig.OFFICE_LNG,
                selfiePhotoPath = null,
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun completePatrolPoint(
        patrolId: String,
        conditionNote: String,
        photoPath: String?,
        gpsLabel: String
    ) {
        val entity = dao.getSecurityPatrolById(patrolId) ?: return
        val nowWib = currentTimeWib()
        val finalNote = conditionNote.ifBlank { "Kondisi area aman dan terkendali." }

        dao.updateSecurityPatrol(
            entity.copy(
                statusName = TaskStatus.DONE.name,
                scannedAt = nowWib,
                conditionNote = finalNote,
                photoPath = photoPath
            )
        )

        dao.insertExecutionLog(
            ExecutionLogEntity(
                id = "PT-${System.currentTimeMillis() % 100000}",
                dateLabel = currentDateLabel(),
                timeLabel = nowWib,
                qrCode = entity.qrCode,
                locationName = entity.title,
                divisionName = Division.SECURITY.name,
                summary = finalNote,
                checklistDone = 1,
                checklistTotal = 1,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = nowWib,
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = photoPath,
                gpsLabel = gpsLabel,
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun addGuestEntry(
        visitorName: String,
        originAndPurpose: String,
        badgeNumber: String,
        idCardPhotoPath: String?
    ) {
        val nowWib = currentTimeWib()
        dao.insertGuestLog(
            GuestLogEntity(
                id = "TM-${System.currentTimeMillis() % 100000}",
                visitorName = visitorName.trim(),
                originAndPurpose = originAndPurpose.trim(),
                badgeNumber = badgeNumber.trim().ifBlank { "VP-${(10..99).random()}" },
                checkInTime = nowWib,
                checkOutTime = null,
                statusName = GuestStatus.INSIDE.name,
                idCardPhotoPath = idCardPhotoPath,
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun checkOutGuest(guestId: String) {
        val entity = dao.getGuestById(guestId) ?: return
        dao.updateGuestLog(
            entity.copy(
                statusName = GuestStatus.OUT.name,
                checkOutTime = currentTimeWib()
            )
        )
    }

    suspend fun submitIncident(
        title: String,
        location: String,
        priority: IncidentPriority,
        description: String,
        photoPath: String?
    ) {
        dao.insertIncidentTicket(
            IncidentTicketEntity(
                id = "INC-${System.currentTimeMillis() % 100000}",
                title = title.trim(),
                location = location.trim(),
                priorityName = priority.name,
                description = description.trim(),
                reportedAt = "${currentDateLabel()} • ${currentTimeWib()}",
                isResolved = false,
                photoPath = photoPath,
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    private fun SecurityPatrolEntity.toDomain(): CheckpointTask = CheckpointTask(
        id = id,
        qrCode = qrCode,
        title = title,
        area = area,
        division = Division.SECURITY,
        frequency = TaskFrequency.PATROL_2H,
        scheduleWindow = scheduleWindow,
        slaMinutes = 15,
        status = runCatching { TaskStatus.valueOf(statusName) }.getOrDefault(TaskStatus.PENDING),
        completedAt = scannedAt,
        note = conditionNote,
        afterPhotoPath = photoPath,
        routeOrder = routeOrder
    )

    private fun GuestLogEntity.toDomain(): GuestLogEntry = GuestLogEntry(
        id = id,
        visitorName = visitorName,
        originAndPurpose = originAndPurpose,
        badgeNumber = badgeNumber,
        checkInTime = checkInTime,
        checkOutTime = checkOutTime,
        status = runCatching { GuestStatus.valueOf(statusName) }.getOrDefault(GuestStatus.INSIDE),
        idCardPhotoPath = idCardPhotoPath
    )

    private fun IncidentTicketEntity.toDomain(): IncidentTicket = IncidentTicket(
        id = id,
        title = title,
        location = location,
        priority = runCatching { IncidentPriority.valueOf(priorityName) }.getOrDefault(IncidentPriority.HIGH),
        description = description,
        reportedAt = reportedAt,
        isResolved = isResolved,
        photoPath = photoPath
    )

    private fun AttendanceEntity.toDomain(): AttendanceState = AttendanceState(
        isCheckedIn = isCheckedIn,
        checkInTime = checkInTime,
        gpsDistanceMeters = gpsDistanceMeters,
        isInsideGeofence = isInsideGeofence,
        isMockLocationClean = isMockLocationClean,
        dateLabel = dateLabel,
        latitude = latitude,
        longitude = longitude,
        selfiePhotoPath = selfiePhotoPath
    )

    private fun defaultSecurityAttendance(): AttendanceState = AttendanceState(
        isCheckedIn = true,
        checkInTime = "06.51 WIB",
        gpsDistanceMeters = 8,
        isInsideGeofence = true,
        isMockLocationClean = true,
        dateLabel = currentDateLabel()
    )

    private fun currentTimeWib(): String {
        return "${SimpleDateFormat("HH.mm", Locale.getDefault()).format(Date())} WIB"
    }

    private fun currentDateLabel(): String {
        return SimpleDateFormat("dd MMM yyyy", Locale("id", "ID")).format(Date())
    }

    private fun initialPatrolEntities(): List<SecurityPatrolEntity> = listOf(
        SecurityPatrolEntity(
            id = "sec-1",
            qrCode = "GRT-001",
            title = "Gerbang utama",
            area = "Akses depan kantor",
            scheduleWindow = "07.00–07.15",
            statusName = TaskStatus.DONE.name,
            scannedAt = "07.12 WIB",
            conditionNote = "Aman • Palang gerbang & penerangan pos normal.",
            photoPath = null,
            routeOrder = 1
        ),
        SecurityPatrolEntity(
            id = "sec-2",
            qrCode = "PRK-002",
            title = "Area parkir",
            area = "Halaman depan & samping",
            scheduleWindow = "07.15–07.30",
            statusName = TaskStatus.DONE.name,
            scannedAt = "07.25 WIB",
            conditionNote = "Aman • Kendaraan tertib dan terkunci rapi.",
            photoPath = null,
            routeOrder = 2
        ),
        SecurityPatrolEntity(
            id = "sec-3",
            qrCode = "KOR-101",
            title = "Koridor Lantai 1",
            area = "Gedung utama lantai 1",
            scheduleWindow = "09.00–09.15",
            statusName = TaskStatus.PENDING.name,
            scannedAt = null,
            conditionNote = null,
            photoPath = null,
            routeOrder = 3
        ),
        SecurityPatrolEntity(
            id = "sec-4",
            qrCode = "HLM-003",
            title = "Halaman belakang",
            area = "Sisi belakang & rumah genset",
            scheduleWindow = "09.15–09.30",
            statusName = TaskStatus.PENDING.name,
            scannedAt = null,
            conditionNote = null,
            photoPath = null,
            routeOrder = 4
        )
    )

    private fun initialGuestEntities(): List<GuestLogEntity> {
        val now = System.currentTimeMillis()
        return listOf(
            GuestLogEntity(
                id = "TM-03",
                visitorName = "Siti Rahma",
                originAndPurpose = "Mahasiswa • Observasi data statistik",
                badgeNumber = "VP-14",
                checkInTime = "10.02 WIB",
                checkOutTime = null,
                statusName = GuestStatus.INSIDE.name,
                idCardPhotoPath = null,
                createdAtMillis = now - 600_000
            ),
            GuestLogEntity(
                id = "TM-02",
                visitorName = "Dedi Kurniawan",
                originAndPurpose = "Mitra • Serah dokumen laporan",
                badgeNumber = "VP-12",
                checkInTime = "09.15 WIB",
                checkOutTime = null,
                statusName = GuestStatus.INSIDE.name,
                idCardPhotoPath = null,
                createdAtMillis = now - 2_400_000
            ),
            GuestLogEntity(
                id = "TM-01",
                visitorName = "Rina Wulandari",
                originAndPurpose = "BPS Provinsi • Koordinasi sensus",
                badgeNumber = "VP-08",
                checkInTime = "08.05 WIB",
                checkOutTime = "09.40 WIB",
                statusName = GuestStatus.OUT.name,
                idCardPhotoPath = null,
                createdAtMillis = now - 5_400_000
            )
        )
    }

    private fun initialIncidentEntities(): List<IncidentTicketEntity> = listOf(
        IncidentTicketEntity(
            id = "INC-011",
            title = "Lampu koridor mati",
            location = "Koridor Lantai 2 (QR-014)",
            priorityName = IncidentPriority.LOW.name,
            description = "Satu lampu LED di sisi barat tidak menyala saat patroli pagi.",
            reportedAt = "${currentDateLabel()} • 08.20 WIB",
            isResolved = false,
            photoPath = null,
            createdAtMillis = System.currentTimeMillis() - 4_000_000
        )
    )

    companion object {
        const val SECURITY_ATT_ID = "att-security-today"
    }
}
