package com.example.data

enum class Division(val label: String) {
    CLEANING("Cleaning Service"),
    SECURITY("Security")
}

enum class TaskFrequency(val label: String) {
    HOURLY("Setiap jam"),
    DAILY("Setiap hari"),
    WEEKLY("Setiap minggu"),
    PATROL_2H("Setiap 2 jam")
}

enum class TaskStatus(val label: String) {
    PENDING("Belum"),
    IN_PROGRESS("Dikerjakan"),
    DONE("Selesai"),
    REJECTED("Perlu diulang")
}

enum class VerificationStatus(val label: String) {
    PENDING("Menunggu dicek"),
    APPROVED("Diterima"),
    REJECTED("Perlu diulang")
}

enum class IncidentPriority(val label: String) {
    LOW("Biasa"),
    HIGH("Penting"),
    SOS("Darurat")
}

enum class GuestStatus(val label: String) {
    INSIDE("Di dalam"),
    OUT("Keluar"), REJECTED("Ditolak")
}

enum class ProofMode(val label: String) {
    AFTER_ONLY("Sesudah saja"),
    BEFORE_AFTER("Sebelum dan sesudah")
}

data class UserProfile(
    val userId: String,
    val nip: String,
    val name: String,
    val division: Division,
    val role: String = "OFFICER",
    val roleLabel: String,
    val siteName: String,
    val shiftCode: String,
    val shiftTimeRange: String,
    val zoneName: String,
    val supervisorName: String,
    val statusLabel: String,
    val deviceId: String = "",
    val status: String = "ACTIVE",
    val email: String = ""
) {
    val isManager: Boolean get() = role == "MANAGER"

    /** Peran yang ditampilkan ke pengguna. Dihitung dari peran dan unit, bukan dari teks jabatan yang bisa usang. */
    val roleName: String
        get() = when (role) {
            "MANAGER" -> "Manajer"
            "SUPERVISOR" -> "Supervisor"
            else -> "Petugas ${division.label}"
        }
    val isStaff: Boolean get() = role == "SUPERVISOR" || isManager
    val isActive: Boolean get() = status == "ACTIVE"
    val isPending: Boolean get() = status == "PENDING"
}

enum class DeviceBindingStatus {
    MATCHED,
    UNBOUND_NEEDS_PAIRING,
    MISMATCH_BLOCKED
}

object DeviceBindingGuard {
    fun evaluate(profile: UserProfile, currentDeviceId: String): DeviceBindingStatus {
        val registered = profile.deviceId.trim()
        val current = currentDeviceId.trim()
        if (registered.isEmpty() || registered.equals("ANDROID", ignoreCase = true)) {
            return DeviceBindingStatus.UNBOUND_NEEDS_PAIRING
        }
        if (registered.equals(current, ignoreCase = true)) {
            return DeviceBindingStatus.MATCHED
        }
        // Device binding ketat diterapkan untuk akun Officer agar mencegah titip absen.
        return if (profile.role == "OFFICER") {
            DeviceBindingStatus.MISMATCH_BLOCKED
        } else {
            DeviceBindingStatus.MATCHED
        }
    }
}

data class AttendanceState(
    val docId: String? = null,
    val isCheckedIn: Boolean = false,
    val checkInTime: String? = null,
    val checkOutTime: String? = null,
    val gpsDistanceMeters: Int = 0,
    val isInsideGeofence: Boolean = false,
    val isMockLocationClean: Boolean = true,
    val dateLabel: String = "Hari ini",
    val latitude: Double = OfficeConfig.OFFICE_LAT,
    val longitude: Double = OfficeConfig.OFFICE_LNG,
    val selfiePhotoPath: String? = null
)

data class ChecklistItem(
    val id: String,
    val label: String,
    val isChecked: Boolean = false
)

data class CheckpointTask(
    val id: String,
    val qrCode: String,
    val title: String,
    val area: String,
    val division: Division,
    val frequency: TaskFrequency,
    val scheduleWindow: String,
    val slaMinutes: Int,
    val status: TaskStatus,
    val completedAt: String? = null,
    val startedAt: String? = null,
    val createdAtMillis: Long = 0L,
    val checklist: List<ChecklistItem> = emptyList(),
    val note: String? = null,
    val rejectionReason: String? = null,
    val verifiedBy: String? = null,
    val verifiedAt: String? = null,
    val proofMode: ProofMode = ProofMode.AFTER_ONLY,
    val beforePhotoPath: String? = null,
    val afterPhotoPath: String? = null,
    val routeOrder: Int = 0,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val radiusMeters: Int? = null
) {
    val hasCoordinates: Boolean
        get() = latitude != null && longitude != null &&
            !(latitude == 0.0 && longitude == 0.0)
}

data class ExecutionLogItem(
    val id: String,
    val dateLabel: String,
    val timeLabel: String,
    val qrCode: String,
    val locationName: String,
    val division: Division,
    val summary: String,
    val checklistDone: Int,
    val checklistTotal: Int,
    val verificationStatus: VerificationStatus,
    val verifiedBy: String? = null,
    val verifiedAt: String? = null,
    val rejectionReason: String? = null,
    val beforePhotoPath: String? = null,
    val afterPhotoPath: String? = null,
    val gpsLabel: String? = null,
    val userId: String = "",
    val userName: String = "",
    val dateKey: String = "",
    val checkpointId: String = "",
    val createdAtMillis: Long = 0L,
    val startTimeLabel: String? = null,
    val verifiedByName: String? = null
) {
    /** 07.05 – 07.25, atau jam selesai saja untuk laporan lama. */
    val timeSpan: String get() = timeSpan(startTimeLabel, timeLabel)
}

fun timeSpan(start: String?, end: String): String {
    val to = end.removeSuffix(" WIB")
    val from = start?.removeSuffix(" WIB")
    return if (from.isNullOrBlank() || from == to) to else "$from – $to"
}

data class GuestLogEntry(
    val id: String,
    val visitorName: String,
    val originAndPurpose: String,
    val badgeNumber: String,
    val checkInTime: String,
    val checkOutTime: String? = null,
    val status: GuestStatus,
    val idCardPhotoPath: String? = null,
    val phone: String = "",
    val createdAtMillis: Long = 0L
)

data class IncidentTicket(
    val id: String,
    val title: String,
    val location: String,
    val priority: IncidentPriority,
    val description: String,
    val reportedAt: String,
    val isResolved: Boolean = false,
    val photoPath: String? = null,
    val reporterName: String = "",
    val gpsLabel: String? = null,
    val secondPhotoPath: String? = null,
    val createdAtMillis: Long = 0L
) {
    val photos: List<String> get() = listOfNotNull(photoPath, secondPhotoPath).filter { it.isNotBlank() }
}

data class ShiftScheduleItem(
    val id: String = "",
    val dayLabel: String,
    val dateLabel: String,
    val timeRange: String,
    val shiftName: String,
    val isToday: Boolean = false,
    /** yyyy-MM-dd */
    val dateKey: String = ""
) {
    val kind: ShiftKind
        get() {
            val text = "$shiftName $timeRange".lowercase()
            return when {
                "libur" in text -> ShiftKind.OFF
                "malam" in text -> ShiftKind.NIGHT
                "siang" in text || "sore" in text -> ShiftKind.AFTERNOON
                else -> ShiftKind.MORNING
            }
        }
}

enum class ShiftKind(val label: String) { MORNING("Pagi"), AFTERNOON("Siang"), NIGHT("Malam"), OFF("Libur") }

/** Kehadiran satu petugas hari ini, untuk layar pemantauan. */
data class PersonToday(
    val profile: UserProfile,
    val checkIn: String?,
    val checkOut: String?,
    val reportCount: Int,
    val selfiePath: String?
)

data class LiveGpsReading(
    val latitude: Double,
    val longitude: Double,
    val distanceMeters: Int,
    val isInsideGeofence: Boolean,
    val isMockDetected: Boolean,
    val hasFix: Boolean,
    val sourceLabel: String,
    val isPermissionGranted: Boolean,
    val accuracyMeters: Float? = null
)

data class BroadcastNotification(
    val id: String,
    val title: String,
    val body: String,
    val targetDivision: String,
    val priority: String,
    val senderName: String,
    val senderRole: String,
    val createdAtMillis: Long,
    val sentAtLabel: String
) {
    val isUrgent: Boolean
        get() = priority.equals("URGENT", ignoreCase = true)

    fun matchesDivision(division: Division): Boolean =
        targetDivision.equals("ALL", ignoreCase = true) ||
            targetDivision.equals(division.name, ignoreCase = true)
}

/** Data pribadi dan kontrak petugas. Hanya pemilik dan Manajer yang bisa membacanya. */
data class PrivateInfo(
    val nik: String = "", val birth: String = "", val phone: String = "", val address: String = "",
    val vendor: String = "", val contractStart: String = "", val contractEnd: String = ""
)
