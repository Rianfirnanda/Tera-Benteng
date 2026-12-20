package com.example.data.local

import com.example.data.AttendanceState
import com.example.data.ChecklistItem
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.VerificationStatus
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class CleaningLocalRepository(private val dao: SipantauDao) {

    val cleaningTasksFlow: Flow<List<CheckpointTask>> = dao.observeCleaningTasks()
        .map { list -> list.map { it.toDomain() } }

    val cleaningAttendanceFlow: Flow<AttendanceState> = dao.observeAttendance(CLEANING_ATT_ID)
        .map { entity -> entity?.toDomain() ?: defaultCleaningAttendance() }

    val executionLogsFlow: Flow<List<ExecutionLogItem>> = dao.observeExecutionLogs()
        .map { list -> list.map { it.toDomain() } }

    suspend fun ensureSeedData() {
        if (dao.countCleaningTasks() == 0) {
            dao.insertCleaningTasks(initialCleaningTaskEntities())
        }
        if (dao.countAttendance() == 0) {
            dao.upsertAttendance(
                AttendanceEntity(
                    id = CLEANING_ATT_ID,
                    divisionName = Division.CLEANING.name,
                    isCheckedIn = true,
                    checkInTime = "07.03 WIB",
                    dateLabel = currentDateLabel(),
                    gpsDistanceMeters = 12,
                    isInsideGeofence = true,
                    isMockLocationClean = true,
                    latitude = OfficeConfig.OFFICE_LAT,
                    longitude = OfficeConfig.OFFICE_LNG,
                    selfiePhotoPath = null,
                    updatedAtMillis = System.currentTimeMillis()
                )
            )
        }
        if (dao.countExecutionLogs() == 0) {
            dao.insertExecutionLogs(initialExecutionLogEntities())
        }
    }

    suspend fun saveCheckIn(
        distanceMeters: Int,
        latitude: Double,
        longitude: Double,
        selfiePhotoPath: String
    ) {
        val nowWib = currentTimeWib()
        dao.upsertAttendance(
            AttendanceEntity(
                id = CLEANING_ATT_ID,
                divisionName = Division.CLEANING.name,
                isCheckedIn = true,
                checkInTime = nowWib,
                dateLabel = currentDateLabel(),
                gpsDistanceMeters = distanceMeters,
                isInsideGeofence = distanceMeters <= OfficeConfig.MAX_GEOFENCE_RADIUS_METERS,
                isMockLocationClean = true,
                latitude = latitude,
                longitude = longitude,
                selfiePhotoPath = selfiePhotoPath,
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun saveCheckOut() {
        dao.upsertAttendance(
            AttendanceEntity(
                id = CLEANING_ATT_ID,
                divisionName = Division.CLEANING.name,
                isCheckedIn = false,
                checkInTime = null,
                dateLabel = currentDateLabel(),
                gpsDistanceMeters = 0,
                isInsideGeofence = true,
                isMockLocationClean = true,
                latitude = OfficeConfig.OFFICE_LAT,
                longitude = OfficeConfig.OFFICE_LNG,
                selfiePhotoPath = null,
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun toggleChecklistItem(taskId: String, itemId: String) {
        val entity = dao.getCleaningTaskById(taskId) ?: return
        val items = deserializeChecklist(entity.checklistSerialized).map { item ->
            if (item.id == itemId) item.copy(isChecked = !item.isChecked) else item
        }
        val nextStatus = if (entity.statusName == TaskStatus.PENDING.name && items.any { it.isChecked }) {
            TaskStatus.IN_PROGRESS.name
        } else {
            entity.statusName
        }
        dao.updateCleaningTask(
            entity.copy(
                checklistSerialized = serializeChecklist(items),
                statusName = nextStatus
            )
        )
    }

    suspend fun setProofMode(taskId: String, mode: ProofMode) {
        val entity = dao.getCleaningTaskById(taskId) ?: return
        dao.updateCleaningTask(entity.copy(proofModeName = mode.name))
    }

    suspend fun saveTaskPhoto(taskId: String, isBefore: Boolean, photoPath: String) {
        val entity = dao.getCleaningTaskById(taskId) ?: return
        val updated = if (isBefore) {
            entity.copy(beforePhotoPath = photoPath)
        } else {
            entity.copy(afterPhotoPath = photoPath)
        }
        dao.updateCleaningTask(updated)
    }

    suspend fun completeCleaningTask(
        taskId: String,
        note: String,
        gpsLabel: String
    ) {
        val entity = dao.getCleaningTaskById(taskId) ?: return
        val nowWib = currentTimeWib()
        val nowDate = currentDateLabel()
        val items = deserializeChecklist(entity.checklistSerialized).map { it.copy(isChecked = true) }
        val finalNote = note.ifBlank { "Area dibersihkan sesuai SOP dan siap diperiksa supervisor." }

        dao.updateCleaningTask(
            entity.copy(
                statusName = TaskStatus.DONE.name,
                completedAt = nowWib,
                note = finalNote,
                checklistSerialized = serializeChecklist(items)
            )
        )

        val log = ExecutionLogEntity(
            id = "EX-${System.currentTimeMillis() % 100000}",
            dateLabel = nowDate,
            timeLabel = nowWib,
            qrCode = entity.qrCode,
            locationName = entity.title,
            divisionName = Division.CLEANING.name,
            summary = finalNote,
            checklistDone = items.size,
            checklistTotal = items.size,
            verificationStatusName = VerificationStatus.PENDING.name,
            verifiedBy = null,
            verifiedAt = null,
            rejectionReason = null,
            beforePhotoPath = entity.beforePhotoPath,
            afterPhotoPath = entity.afterPhotoPath,
            gpsLabel = gpsLabel,
            createdAtMillis = System.currentTimeMillis()
        )
        dao.insertExecutionLog(log)
    }

    suspend fun recordSecurityPatrolLog(log: ExecutionLogItem) {
        dao.insertExecutionLog(
            ExecutionLogEntity(
                id = log.id,
                dateLabel = log.dateLabel,
                timeLabel = log.timeLabel,
                qrCode = log.qrCode,
                locationName = log.locationName,
                divisionName = log.division.name,
                summary = log.summary,
                checklistDone = log.checklistDone,
                checklistTotal = log.checklistTotal,
                verificationStatusName = log.verificationStatus.name,
                verifiedBy = log.verifiedBy,
                verifiedAt = log.verifiedAt,
                rejectionReason = log.rejectionReason,
                beforePhotoPath = log.beforePhotoPath,
                afterPhotoPath = log.afterPhotoPath,
                gpsLabel = log.gpsLabel,
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    private fun CleaningTaskEntity.toDomain(): CheckpointTask = CheckpointTask(
        id = id,
        qrCode = qrCode,
        title = title,
        area = area,
        division = Division.CLEANING,
        frequency = runCatching { TaskFrequency.valueOf(frequencyName) }.getOrDefault(TaskFrequency.DAILY),
        scheduleWindow = scheduleWindow,
        slaMinutes = slaMinutes,
        status = runCatching { TaskStatus.valueOf(statusName) }.getOrDefault(TaskStatus.PENDING),
        completedAt = completedAt,
        checklist = deserializeChecklist(checklistSerialized),
        note = note,
        proofMode = runCatching { ProofMode.valueOf(proofModeName) }.getOrDefault(ProofMode.AFTER_ONLY),
        beforePhotoPath = beforePhotoPath,
        afterPhotoPath = afterPhotoPath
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

    private fun ExecutionLogEntity.toDomain(): ExecutionLogItem = ExecutionLogItem(
        id = id,
        dateLabel = dateLabel,
        timeLabel = timeLabel,
        qrCode = qrCode,
        locationName = locationName,
        division = runCatching { Division.valueOf(divisionName) }.getOrDefault(Division.CLEANING),
        summary = summary,
        checklistDone = checklistDone,
        checklistTotal = checklistTotal,
        verificationStatus = runCatching { VerificationStatus.valueOf(verificationStatusName) }
            .getOrDefault(VerificationStatus.PENDING),
        verifiedBy = verifiedBy,
        verifiedAt = verifiedAt,
        rejectionReason = rejectionReason,
        beforePhotoPath = beforePhotoPath,
        afterPhotoPath = afterPhotoPath,
        gpsLabel = gpsLabel
    )

    private fun defaultCleaningAttendance(): AttendanceState = AttendanceState(
        isCheckedIn = false,
        checkInTime = null,
        gpsDistanceMeters = 12,
        isInsideGeofence = true,
        isMockLocationClean = true,
        dateLabel = currentDateLabel()
    )

    private fun serializeChecklist(items: List<ChecklistItem>): String {
        return items.joinToString("|") { item ->
            "${item.id}::${item.label.replace("|", " ").replace("::", " ")}::${if (item.isChecked) "1" else "0"}"
        }
    }

    private fun deserializeChecklist(raw: String): List<ChecklistItem> {
        if (raw.isBlank()) return emptyList()
        return raw.split("|").mapNotNull { part ->
            val tokens = part.split("::")
            if (tokens.size < 3) null
            else ChecklistItem(
                id = tokens[0],
                label = tokens[1],
                isChecked = tokens[2] == "1"
            )
        }
    }

    private fun currentTimeWib(): String {
        val formatter = SimpleDateFormat("HH.mm", Locale.getDefault())
        return "${formatter.format(Date())} WIB"
    }

    private fun currentDateLabel(): String {
        val formatter = SimpleDateFormat("dd MMM yyyy", Locale("id", "ID"))
        return formatter.format(Date())
    }

    private fun initialCleaningTaskEntities(): List<CleaningTaskEntity> = listOf(
        CleaningTaskEntity(
            id = "cs-1",
            qrCode = "RKU-001",
            title = "R. Kerja Subbag Umum",
            area = "Lantai 1 · Sayap Barat",
            frequencyName = TaskFrequency.DAILY.name,
            scheduleWindow = "07.05–07.25",
            slaMinutes = 20,
            statusName = TaskStatus.DONE.name,
            completedAt = "07.22 WIB",
            checklistSerialized = serializeChecklist(
                listOf(
                    ChecklistItem("c1", "Membersihkan meja dan peralatan kerja", true),
                    ChecklistItem("c2", "Menyapu dan mengepel lantai", true),
                    ChecklistItem("c3", "Mengosongkan tempat sampah", true),
                    ChecklistItem("c4", "Menata kembali kursi dan merapikan area", true)
                )
            ),
            note = "Pembersihan rutin pagi selesai sesuai SOP.",
            proofModeName = ProofMode.AFTER_ONLY.name,
            beforePhotoPath = null,
            afterPhotoPath = null,
            sortOrder = 1
        ),
        CleaningTaskEntity(
            id = "cs-2",
            qrCode = "TLT-001",
            title = "Toilet Lantai 1",
            area = "Lantai 1 · Area Publik",
            frequencyName = TaskFrequency.HOURLY.name,
            scheduleWindow = "08.00–08.15",
            slaMinutes = 15,
            statusName = TaskStatus.DONE.name,
            completedAt = "08.12 WIB",
            checklistSerialized = serializeChecklist(
                listOf(
                    ChecklistItem("c5", "Membersihkan wastafel dan cermin", true),
                    ChecklistItem("c6", "Membersihkan kloset dan urinoir", true),
                    ChecklistItem("c7", "Memastikan lantai kering dan tidak licin", true),
                    ChecklistItem("c8", "Mengisi ulang sabun tangan dan tisu", true)
                )
            ),
            note = "Stok sabun dan tisu sudah terisi penuh.",
            proofModeName = ProofMode.AFTER_ONLY.name,
            beforePhotoPath = null,
            afterPhotoPath = null,
            sortOrder = 2
        ),
        CleaningTaskEntity(
            id = "cs-3",
            qrCode = "KDR-001",
            title = "Koridor Lantai 1",
            area = "Lantai 1 · Jalur Utama",
            frequencyName = TaskFrequency.DAILY.name,
            scheduleWindow = "08.30–08.50",
            slaMinutes = 20,
            statusName = TaskStatus.DONE.name,
            completedAt = "08.46 WIB",
            checklistSerialized = serializeChecklist(
                listOf(
                    ChecklistItem("c9", "Membersihkan debu pada pegangan dan lis", true),
                    ChecklistItem("c10", "Menyapu area koridor depan hingga belakang", true),
                    ChecklistItem("c11", "Mengepel lantai dengan cairan pembersih", true),
                    ChecklistItem("c12", "Memastikan koridor kering dan aman", true)
                )
            ),
            note = "Area jalur pelayanan sudah bersih dan kering.",
            proofModeName = ProofMode.AFTER_ONLY.name,
            beforePhotoPath = null,
            afterPhotoPath = null,
            sortOrder = 3
        ),
        CleaningTaskEntity(
            id = "cs-4",
            qrCode = "RPT-001",
            title = "Ruang Rapat Utama",
            area = "Lantai 2 · Sayap Timur",
            frequencyName = TaskFrequency.DAILY.name,
            scheduleWindow = "09.00–09.25",
            slaMinutes = 25,
            statusName = TaskStatus.IN_PROGRESS.name,
            completedAt = null,
            checklistSerialized = serializeChecklist(
                listOf(
                    ChecklistItem("c13", "Mengelap meja rapat dan kursi", true),
                    ChecklistItem("c14", "Membersihkan layar presentasi dan podium", false),
                    ChecklistItem("c15", "Menyapu dan mengepel seluruh lantai", false),
                    ChecklistItem("c16", "Memastikan tempat sampah kosong", false)
                )
            ),
            note = null,
            proofModeName = ProofMode.AFTER_ONLY.name,
            beforePhotoPath = null,
            afterPhotoPath = null,
            sortOrder = 4
        ),
        CleaningTaskEntity(
            id = "cs-5",
            qrCode = "PNT-001",
            title = "Pantry & Dapur",
            area = "Lantai 1 · Sayap Timur",
            frequencyName = TaskFrequency.HOURLY.name,
            scheduleWindow = "10.00–10.15",
            slaMinutes = 15,
            statusName = TaskStatus.REJECTED.name,
            completedAt = null,
            checklistSerialized = serializeChecklist(
                listOf(
                    ChecklistItem("c17", "Membersihkan bak cuci piring dan kran", true),
                    ChecklistItem("c18", "Mengelap meja pantry dan dispenser", false),
                    ChecklistItem("c19", "Membuang sampah basah dan ganti plastik", true)
                )
            ),
            note = "Wastafel masih tampak sisa sabun dan area dispenser belum dilap.",
            proofModeName = ProofMode.BEFORE_AFTER.name,
            beforePhotoPath = null,
            afterPhotoPath = null,
            sortOrder = 5
        )
    )

    private fun initialExecutionLogEntities(): List<ExecutionLogEntity> {
        val now = System.currentTimeMillis()
        return listOf(
            ExecutionLogEntity(
                id = "EX-105",
                dateLabel = currentDateLabel(),
                timeLabel = "08.46 WIB",
                qrCode = "KDR-001",
                locationName = "Koridor Lantai 1",
                divisionName = Division.CLEANING.name,
                summary = "Area jalur pelayanan sudah bersih dan kering.",
                checklistDone = 4,
                checklistTotal = 4,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "08.52 WIB",
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = OfficeConfig.formatCoordinates(OfficeConfig.OFFICE_LAT, OfficeConfig.OFFICE_LNG),
                createdAtMillis = now - 600_000
            ),
            ExecutionLogEntity(
                id = "EX-104",
                dateLabel = currentDateLabel(),
                timeLabel = "08.12 WIB",
                qrCode = "TLT-001",
                locationName = "Toilet Lantai 1",
                divisionName = Division.CLEANING.name,
                summary = "Pemeriksaan rutin per jam, sabun & tisu terisi ulang.",
                checklistDone = 4,
                checklistTotal = 4,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "08.18 WIB",
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = OfficeConfig.formatCoordinates(OfficeConfig.OFFICE_LAT, OfficeConfig.OFFICE_LNG),
                createdAtMillis = now - 1_800_000
            ),
            ExecutionLogEntity(
                id = "EX-103",
                dateLabel = currentDateLabel(),
                timeLabel = "07.45 WIB",
                qrCode = "PNT-001",
                locationName = "Pantry & Dapur",
                divisionName = Division.CLEANING.name,
                summary = "Pembersihan pagi area dapur.",
                checklistDone = 2,
                checklistTotal = 3,
                verificationStatusName = VerificationStatus.REJECTED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "07.58 WIB",
                rejectionReason = "Wastafel masih tampak sisa sabun dan area dispenser belum dilap.",
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = OfficeConfig.formatCoordinates(OfficeConfig.OFFICE_LAT, OfficeConfig.OFFICE_LNG),
                createdAtMillis = now - 3_600_000
            ),
            ExecutionLogEntity(
                id = "EX-102",
                dateLabel = currentDateLabel(),
                timeLabel = "07.22 WIB",
                qrCode = "RKU-001",
                locationName = "R. Kerja Subbag Umum",
                divisionName = Division.CLEANING.name,
                summary = "General cleaning pagi selesai tepat waktu.",
                checklistDone = 4,
                checklistTotal = 4,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "07.28 WIB",
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = OfficeConfig.formatCoordinates(OfficeConfig.OFFICE_LAT, OfficeConfig.OFFICE_LNG),
                createdAtMillis = now - 5_400_000
            ),
            ExecutionLogEntity(
                id = "PT-202",
                dateLabel = currentDateLabel(),
                timeLabel = "07.25 WIB",
                qrCode = "PRK-002",
                locationName = "Area Parkir",
                divisionName = Division.SECURITY.name,
                summary = "Rute parkir depan dan samping aman terkendali.",
                checklistDone = 2,
                checklistTotal = 2,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "07.30 WIB",
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = null,
                createdAtMillis = now - 5_100_000
            ),
            ExecutionLogEntity(
                id = "PT-201",
                dateLabel = currentDateLabel(),
                timeLabel = "07.12 WIB",
                qrCode = "GRT-001",
                locationName = "Gerbang Utama",
                divisionName = Division.SECURITY.name,
                summary = "Pengecekan palang gerbang dan serah terima kunci.",
                checklistDone = 2,
                checklistTotal = 2,
                verificationStatusName = VerificationStatus.APPROVED.name,
                verifiedBy = "Andi Pratama, S.E.",
                verifiedAt = "07.16 WIB",
                rejectionReason = null,
                beforePhotoPath = null,
                afterPhotoPath = null,
                gpsLabel = null,
                createdAtMillis = now - 6_000_000
            )
        )
    }

    companion object {
        const val CLEANING_ATT_ID = "att-cleaning-today"
    }
}
