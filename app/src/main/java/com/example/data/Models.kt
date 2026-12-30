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

/** Hak akses; daftarnya sama dengan firestore.rules dan web. */
object Access {
    const val MONITOR = "monitor"
    const val REPORTS = "reports"
    const val INCIDENTS = "incidents"
    const val GUESTS = "guests"
    const val BROADCAST = "broadcast"
    const val POINTS = "points"
    const val PEOPLE = "people"
    /** Klien: hanya portal di web, tanpa data mentah. */
    const val CLIENT = "client"
    val SUPERVISOR = setOf(MONITOR, REPORTS, INCIDENTS, GUESTS, BROADCAST, POINTS, "recap")
    val ALL = SUPERVISOR + setOf("schedules", PEOPLE, "private", "settings", CLIENT)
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
    val email: String = "",
    /** Hak akses dari peran buatan Admin; null berarti hak bawaan peran itu. */
    val customPermissions: Set<String>? = null,
    val customRoleName: String? = null,
    val fieldRole: Boolean = false,
    val photoRef: String? = null
) {
    val isManager: Boolean get() = role == "MANAGER"

    val permissions: Set<String>
        get() = when (role) {
            "MANAGER" -> Access.ALL
            "OFFICER" -> emptySet()
            else -> customPermissions ?: if (role == "SUPERVISOR") Access.SUPERVISOR else emptySet()
        }

    fun can(permission: String): Boolean = permission in permissions

    /** Bertugas di lapangan: absen, tugas, dan jadwal. Sebuah peran bisa sekaligus bertugas dan mengawasi. */
    val isField: Boolean get() = role == "OFFICER" || fieldRole || !isStaff

    /** Peran yang ditampilkan ke pengguna. Dihitung dari peran dan unit, bukan dari teks jabatan yang bisa usang. */
    val roleName: String
        get() = when (role) {
            "MANAGER" -> "Admin"
            "SUPERVISOR" -> customRoleName ?: "Supervisor"
            "OFFICER" -> "Petugas ${division.label}"
            else -> customRoleName ?: "Petugas ${division.label}"
        }
    /** Di bawah nama: unit untuk petugas biasa, nama peran untuk lainnya. */
    val title: String get() = if (role == "OFFICER") division.label else roleName
    val isClient: Boolean get() = !isManager && can(Access.CLIENT)
    val isStaff: Boolean get() = can(Access.MONITOR)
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
        return if (profile.isField) {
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
    val radiusMeters: Int? = null,
    /** Nama rekan yang sudah mengerjakannya; tugas ini terkunci untuk petugas lain. */
    val doneBy: String? = null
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
    val createdAtMillis: Long = 0L,
    val vehicle: String = ""
)

/** Serah terima barang jaga antar-shift. */
data class Handover(
    val id: String, val fromUid: String, val fromName: String, val items: List<String>, val note: String,
    val toName: String?, val createdAtMillis: Long, val receivedAtMillis: Long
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
    val createdAtMillis: Long = 0L,
    /** Pengawas yang menangani. */
    val handler: String? = null,
    /** Kapan mulai ditangani, atau selesai bila langsung diselesaikan. */
    val respondedAtMillis: Long = 0L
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
            if (timeRange.equals("Libur", ignoreCase = true) || shiftName.equals("Libur", ignoreCase = true)) return ShiftKind.OFF
            // Selesai keesokan harinya berarti shift malam, walau mulainya sore (16.00 - 08.00).
            if (WorkTime.endsNextDay(timeRange)) return ShiftKind.NIGHT
            // Dari jam mulainya, supaya shift buatan sendiri dengan nama apa pun tetap benar.
            return when (Regex("""^\s*(\d{1,2})[.:]""").find(timeRange)?.groupValues?.get(1)?.toInt()) {
                in 4..10 -> ShiftKind.MORNING
                in 11..17 -> ShiftKind.AFTERNOON
                null -> if ("malam" in shiftName.lowercase()) ShiftKind.NIGHT else ShiftKind.MORNING
                else -> ShiftKind.NIGHT
            }
        }
}

enum class ShiftKind(val label: String) { MORNING("Pagi"), AFTERNOON("Sore"), NIGHT("Malam"), OFF("Libur") }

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
    val accuracyMeters: Float? = null,
    /** Jam HP berbeda jauh dari jam satelit. */
    val isClockWrong: Boolean = false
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

/** Data pribadi dan kontrak petugas. Hanya pemilik dan Admin yang bisa membacanya. */
data class PrivateInfo(
    val nik: String = "", val birth: String = "", val phone: String = "", val address: String = "",
    val vendor: String = "", val contractStart: String = "", val contractEnd: String = ""
)
