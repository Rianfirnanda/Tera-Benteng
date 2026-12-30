package com.example.data.firebase

import com.google.firebase.firestore.Exclude
import androidx.annotation.Keep
import com.example.data.AttendanceState
import com.example.data.BroadcastNotification
import com.example.data.ChecklistItem
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.WorkTime
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class UserProfileDoc(
    @DocumentId val id: String = "",
    val userId: String = "",
    val nip: String = "",
    val nama: String = "",
    val email: String = "",
    val divisi: String = "CLEANING",
    val role: String = "OFFICER",
    val jabatan: String = "",
    val siteId: String = "bps-bengkulu-tengah",
    val siteName: String = OfficeConfig.OFFICE_NAME,
    val shiftCode: String = "Pagi",
    val shiftTimeRange: String = "07.00 - 15.00 WIB",
    val zoneName: String = "",
    val supervisorName: String = "",
    val deviceId: String = "",
    val status: String = "ACTIVE",
    val photoRef: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun isField(roles: Map<String, RoleDoc> = emptyMap()): Boolean = role == "OFFICER" || roles[role]?.field == true

    fun toDomain(roles: Map<String, RoleDoc> = emptyMap()): UserProfile {
        val custom = roles[role]
        val division = runCatching { Division.valueOf(divisi) }.getOrDefault(Division.CLEANING)
        return UserProfile(
            userId = userId.ifBlank { id },
            nip = nip,
            name = nama,
            division = division,
            role = role.ifBlank { "OFFICER" },
            customPermissions = custom?.permissions?.toSet(),
            customRoleName = custom?.name?.ifBlank { null },
            fieldRole = custom?.field == true,
            photoRef = photoRef.ifBlank { null },
            roleLabel = jabatan.ifBlank {
                if (division == Division.SECURITY) "Petugas Security" else "Petugas Cleaning Service"
            },
            email = email,
            siteName = siteName.ifBlank { OfficeConfig.OFFICE_NAME },
            shiftCode = shiftCode,
            shiftTimeRange = shiftTimeRange,
            zoneName = zoneName.ifBlank { "Area Kantor" },
            supervisorName = supervisorName.ifBlank { "Supervisor" },
            statusLabel = when (status) {
                "ACTIVE" -> "Aktif"
                "PENDING" -> "Menunggu persetujuan"
                else -> "Nonaktif"
            },
            deviceId = deviceId.trim(),
            status = status.ifBlank { "ACTIVE" }.uppercase()
        )
    }
}

/** Peran buatan Admin, atau perubahan hak Supervisor. ID dokumennya dipakai di users.role. */
@Keep
@IgnoreExtraProperties
data class RoleDoc(
    @DocumentId val id: String = "",
    val name: String = "",
    val permissions: List<String> = emptyList(),
    val field: Boolean = false
)

@Keep
@IgnoreExtraProperties
data class CheckpointDoc(
    @DocumentId val id: String = "",
    val qrCode: String = "",
    val title: String = "",
    val area: String = "",
    val division: String = "CLEANING",
    val frequency: String = "DAILY",
    val scheduleWindow: String = "",
    val slaMinutes: Long = 30L,
    val proofMode: String = "AFTER_ONLY",
    val routeOrder: Long = 0L,
    val checklistItems: List<String> = emptyList(),
    val latitude: Double? = null,
    val longitude: Double? = null,
    val radiusMeters: Long? = null,
    /** Kosong berarti semua petugas unit ini. */
    val assignees: List<String> = emptyList(),
    /** ONCE: cukup dikerjakan satu orang. EACH: setiap petugas mengerjakan sendiri. */
    val claimMode: String = "ONCE",
    val createdByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toDomain(
        currentLog: ExecutionLogDoc? = null,
        draftCheckedIds: Set<String> = emptySet(),
        draftBeforePath: String? = null,
        draftAfterPath: String? = null
    ): CheckpointTask {
        val div = runCatching { Division.valueOf(division) }.getOrDefault(Division.CLEANING)
        val freq = runCatching { TaskFrequency.valueOf(frequency) }.getOrDefault(TaskFrequency.DAILY)
        val baseProof = runCatching { ProofMode.valueOf(proofMode) }.getOrDefault(ProofMode.AFTER_ONLY)
        val status = when (currentLog?.verificationStatus) {
            "APPROVED" -> TaskStatus.DONE
            "REJECTED" -> TaskStatus.REJECTED
            "PENDING" -> TaskStatus.DONE
            else -> if (draftCheckedIds.isNotEmpty() || draftBeforePath != null || draftAfterPath != null) {
                TaskStatus.IN_PROGRESS
            } else {
                TaskStatus.PENDING
            }
        }
        val items = checklistItems.mapIndexed { idx, label ->
            val itemId = "${id}_item_$idx"
            ChecklistItem(
                id = itemId,
                label = label,
                isChecked = itemId in draftCheckedIds
            )
        }
        return CheckpointTask(
            id = id,
            qrCode = qrCode,
            title = title,
            area = area,
            division = div,
            frequency = freq,
            scheduleWindow = scheduleWindow,
            slaMinutes = slaMinutes.toInt(),
            status = status,
            completedAt = currentLog?.timeLabel,
            startedAt = currentLog?.startTimeLabel,
            createdAtMillis = createdAt?.toDate()?.time ?: 0L,
            checklist = items,
            note = currentLog?.summary,
            rejectionReason = currentLog?.rejectionReason?.takeIf { it.isNotBlank() },
            verifiedBy = currentLog?.verifiedBy?.takeIf { it.isNotBlank() },
            verifiedAt = currentLog?.verifiedAt?.takeIf { it.isNotBlank() },
            proofMode = baseProof,
            beforePhotoPath = draftBeforePath ?: currentLog?.beforePhotoRef.takeIf { status == TaskStatus.DONE },
            afterPhotoPath = draftAfterPath ?: currentLog?.afterPhotoRef.takeIf { status == TaskStatus.DONE },
            routeOrder = routeOrder.toInt(),
            latitude = latitude,
            longitude = longitude,
            radiusMeters = radiusMeters?.toInt()
        )
    }
}

@Keep
@IgnoreExtraProperties
data class ShiftScheduleDoc(
    @DocumentId val id: String = "",
    val userId: String = "",
    val dayLabel: String = "",
    val dateLabel: String = "",
    val timeRange: String = "",
    val shiftName: String = "",
    val division: String = "SECURITY",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toDomain(todayDateKey: String): ShiftScheduleItem = ShiftScheduleItem(
        id = id,
        dayLabel = dayLabel,
        dateLabel = dateLabel,
        timeRange = timeRange,
        // Jadwal lama menamai shift 15.00 "Siang"; shift buatan sendiri dibiarkan apa adanya.
        shiftName = if (timeRange.trimStart().startsWith("15")) shiftName.replace("Siang", "Sore") else shiftName,
        isToday = WorkTime.normalizeDateLabel(dateLabel) == todayDateKey,
        dateKey = WorkTime.normalizeDateLabel(dateLabel).orEmpty()
    )
}

@Keep
@IgnoreExtraProperties
data class AttendanceLogDoc(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val nip: String = "",
    val division: String = "CLEANING",
    val dateKey: String = "",
    val dateLabel: String = "",
    val checkInTimeLabel: String = "",
    val checkOutTimeLabel: String? = null,
    val gpsDistanceMeters: Long = 0L,
    val insideGeofence: Boolean = false,
    val mockDetected: Boolean = false,
    val latitude: Double = OfficeConfig.OFFICE_LAT,
    val longitude: Double = OfficeConfig.OFFICE_LNG,
    val selfieRef: String? = null,
    val status: String = "CHECKED_IN",
    val capturedAt: Timestamp? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude val madeAt: Long? get() = (capturedAt ?: createdAt)?.toDate()?.time

    fun toDomain(defaultDateLabel: String): AttendanceState = AttendanceState(
        docId = id,
        isCheckedIn = status == "CHECKED_IN",
        checkInTime = checkInTimeLabel.ifBlank { null },
        checkOutTime = checkOutTimeLabel,
        gpsDistanceMeters = gpsDistanceMeters.toInt(),
        isInsideGeofence = insideGeofence,
        isMockLocationClean = !mockDetected,
        dateLabel = dateLabel.ifBlank { defaultDateLabel },
        latitude = latitude,
        longitude = longitude,
        selfiePhotoPath = selfieRef
    )
}

@Keep
@IgnoreExtraProperties
data class ExecutionLogDoc(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val nip: String = "",
    val checkpointId: String = "",
    val dateKey: String = "",
    val dateLabel: String = "",
    val timeLabel: String = "",
    val qrCode: String = "",
    val locationName: String = "",
    val division: String = "CLEANING",
    val summary: String = "",
    val checklistDone: Long = 0L,
    val checklistTotal: Long = 0L,
    val verificationStatus: String = "PENDING",
    val proofMode: String = "AFTER_ONLY",
    val beforePhotoRef: String? = null,
    val afterPhotoRef: String? = null,
    val gpsLabel: String? = null,
    val verifiedBy: String? = null,
    val verifiedAt: String? = null,
    val verifiedByName: String? = null,
    val startTimeLabel: String? = null,
    val rejectionReason: String? = null,
    val capturedAt: Timestamp? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    /** Saat dikerjakan; laporan offline baru sampai di server belakangan. */
    @get:Exclude val madeAt: Long? get() = (capturedAt ?: createdAt)?.toDate()?.time

    fun toDomain(): ExecutionLogItem {
        val div = runCatching { Division.valueOf(division) }.getOrDefault(Division.CLEANING)
        val ver = runCatching { VerificationStatus.valueOf(verificationStatus) }
            .getOrDefault(VerificationStatus.PENDING)
        return ExecutionLogItem(
            id = id,
            dateLabel = dateLabel,
            timeLabel = timeLabel,
            qrCode = qrCode,
            locationName = locationName,
            division = div,
            summary = summary,
            checklistDone = checklistDone.toInt(),
            checklistTotal = checklistTotal.toInt(),
            verificationStatus = ver,
            verifiedBy = verifiedBy,
            verifiedAt = verifiedAt,
            rejectionReason = rejectionReason,
            beforePhotoPath = beforePhotoRef,
            afterPhotoPath = afterPhotoRef,
            gpsLabel = gpsLabel,
            userId = userId,
            userName = userName,
            dateKey = dateKey,
            checkpointId = checkpointId,
            createdAtMillis = madeAt ?: 0L,
            startTimeLabel = startTimeLabel,
            verifiedByName = verifiedByName
        )
    }
}

@Keep
@IgnoreExtraProperties
data class GuestLogDoc(
    @DocumentId val id: String = "",
    val createdByUid: String = "",
    val officerName: String = "",
    val visitorName: String = "",
    val originAndPurpose: String = "",
    val badgeNumber: String = "",
    val checkInTime: String = "",
    val checkOutTime: String? = null,
    val status: String = "INSIDE",
    val idCardPhotoRef: String? = null,
    val visitorPhone: String = "",
    val vehicle: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toDomain(): GuestLogEntry = GuestLogEntry(
        id = id,
        visitorName = visitorName,
        originAndPurpose = originAndPurpose,
        badgeNumber = badgeNumber,
        checkInTime = checkInTime,
        checkOutTime = checkOutTime,
        status = when (status) { "OUT" -> GuestStatus.OUT; "REJECTED" -> GuestStatus.REJECTED; else -> GuestStatus.INSIDE },
        phone = visitorPhone,
        idCardPhotoPath = idCardPhotoRef,
        createdAtMillis = createdAt?.toDate()?.time ?: 0L,
        vehicle = vehicle
    )
}

@Keep
@IgnoreExtraProperties
data class IncidentTicketDoc(
    @DocumentId val id: String = "",
    val pelaporUid: String = "",
    val pelaporNama: String = "",
    val title: String = "",
    val location: String = "",
    val priority: String = "HIGH",
    val description: String = "",
    val reportedAt: String = "",
    val resolved: Boolean = false,
    val photoRef: String? = null,
    val photoRef2: String? = null,
    val gpsLabel: String? = null,
    val picName: String? = null,
    val assignedAt: Timestamp? = null,
    val resolvedAt: Timestamp? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toDomain(): IncidentTicket {
        val prio = runCatching { IncidentPriority.valueOf(priority) }.getOrDefault(IncidentPriority.HIGH)
        return IncidentTicket(
            id = id,
            title = title,
            location = location,
            priority = prio,
            description = description,
            reportedAt = createdAt?.toDate()?.time?.let(WorkTime::dateTime) ?: reportedAt,
            isResolved = resolved,
            photoPath = photoRef,
            reporterName = pelaporNama,
            gpsLabel = gpsLabel,
            secondPhotoPath = photoRef2,
            createdAtMillis = createdAt?.toDate()?.time ?: 0L,
            handler = picName?.ifBlank { null },
            respondedAtMillis = (assignedAt ?: resolvedAt)?.toDate()?.time ?: 0L
        )
    }
}

@Keep
@IgnoreExtraProperties
data class OfficeGeofenceConfigDoc(
    @DocumentId val id: String = "",
    val siteId: String = "bps-bengkulu-tengah",
    val siteName: String = OfficeConfig.OFFICE_NAME,
    val latitude: Double = OfficeConfig.OFFICE_LAT,
    val longitude: Double = OfficeConfig.OFFICE_LNG,
    val geofenceRadiusMeters: Double = OfficeConfig.MAX_GEOFENCE_RADIUS_METERS,
    val updatedBy: String = "",
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class BroadcastNotificationDoc(
    @DocumentId val id: String = "",
    val title: String = "",
    val body: String = "",
    val targetDivision: String = "ALL",
    val priority: String = "NORMAL",
    val senderUid: String = "",
    val senderName: String = "Admin",
    val senderRole: String = "SUPERVISOR",
    @ServerTimestamp val createdAt: Timestamp? = null
) {
    fun toDomain(): BroadcastNotification {
        val date = createdAt?.toDate()
        return BroadcastNotification(
            id = id,
            title = title,
            body = body,
            targetDivision = targetDivision.ifBlank { "ALL" }.uppercase(),
            priority = priority.ifBlank { "NORMAL" }.uppercase(),
            senderName = senderName.ifBlank { "Admin" },
            senderRole = senderRole.ifBlank { "SUPERVISOR" },
            createdAtMillis = date?.time ?: 0L,
            sentAtLabel = WorkTime.dateTime(date?.time ?: 0L)
        )
    }
}

@Keep
@IgnoreExtraProperties
data class UserPrivateDoc(
    val nik: String = "", val birth: String = "", val phone: String = "", val address: String = "",
    val vendor: String = "", val contractStart: String = "", val contractEnd: String = ""
) {
    fun toDomain() = com.example.data.PrivateInfo(nik, birth, phone, address, vendor, contractStart, contractEnd)
}

@Keep
@IgnoreExtraProperties
data class HandoverDoc(
    @DocumentId val id: String = "",
    val fromUid: String = "", val fromName: String = "", val items: List<String> = emptyList(), val note: String = "",
    val toName: String? = null, val receivedAt: Timestamp? = null,
    @ServerTimestamp val createdAt: Timestamp? = null
) {
    fun toDomain() = com.example.data.Handover(id, fromUid, fromName, items, note, toName, createdAt?.toDate()?.time ?: 0L, receivedAt?.toDate()?.time ?: 0L)
}

/** Pekerjaan terakhir di satu titik, ditulis server. */
@Keep
@IgnoreExtraProperties
data class TaskStatusDoc(
    val checkpointId: String = "", val userId: String = "", val userName: String = "", val status: String = "",
    val timeLabel: String = "", val madeAt: Timestamp? = null
)
