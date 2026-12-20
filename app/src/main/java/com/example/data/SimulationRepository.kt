package com.example.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SimulationRepository {

    val cleaningUser = UserProfile(
        userId = "USR-CS-017",
        nip = "CS-017",
        name = "Siti Rahmawati",
        division = Division.CLEANING,
        roleLabel = "Petugas Cleaning Service",
        siteName = "BPS Kabupaten Bengkulu Tengah",
        shiftCode = "Shift Pagi",
        shiftTimeRange = "07.00–15.00 WIB",
        zoneName = "Lantai 1 & Area Publik",
        supervisorName = "Andi Pratama, S.E. (SPV-001)",
        statusLabel = "Aktif"
    )

    val securityUser = UserProfile(
        userId = "USR-SEC-1124",
        nip = "S01124",
        name = "Andi Saputra",
        division = Division.SECURITY,
        roleLabel = "Petugas Security",
        siteName = "BPS Kabupaten Bengkulu Tengah",
        shiftCode = "Shift Pagi",
        shiftTimeRange = "07.00–15.00 WIB",
        zoneName = "Pos Utama & Rute Luar",
        supervisorName = "Andi Pratama, S.E. (SPV-001)",
        statusLabel = "Aktif"
    )

    private val _cleaningAttendance = MutableStateFlow(
        AttendanceState(
            isCheckedIn = true,
            checkInTime = "06.54 WIB",
            gpsDistanceMeters = 12,
            isInsideGeofence = true,
            isMockLocationClean = true,
            dateLabel = "Minggu, 20 Des 2026"
        )
    )
    val cleaningAttendance: StateFlow<AttendanceState> = _cleaningAttendance.asStateFlow()

    private val _securityAttendance = MutableStateFlow(
        AttendanceState(
            isCheckedIn = true,
            checkInTime = "06.51 WIB",
            gpsDistanceMeters = 8,
            isInsideGeofence = true,
            isMockLocationClean = true,
            dateLabel = "Minggu, 20 Des 2026"
        )
    )
    val securityAttendance: StateFlow<AttendanceState> = _securityAttendance.asStateFlow()

    private val _cleaningTasks = MutableStateFlow(initialCleaningTasks())
    val cleaningTasks: StateFlow<List<CheckpointTask>> = _cleaningTasks.asStateFlow()

    private val _securityPatrols = MutableStateFlow(initialSecurityPatrols())
    val securityPatrols: StateFlow<List<CheckpointTask>> = _securityPatrols.asStateFlow()

    private val _executionLogs = MutableStateFlow(initialExecutionLogs())
    val executionLogs: StateFlow<List<ExecutionLogItem>> = _executionLogs.asStateFlow()

    private val _guestLogs = MutableStateFlow(initialGuestLogs())
    val guestLogs: StateFlow<List<GuestLogEntry>> = _guestLogs.asStateFlow()

    private val _incidentTickets = MutableStateFlow(initialIncidents())
    val incidentTickets: StateFlow<List<IncidentTicket>> = _incidentTickets.asStateFlow()

    val securityShifts: List<ShiftScheduleItem> = listOf(
        ShiftScheduleItem("Hari ini", "20 Des 2026", "07.00–15.00 WIB", "Shift Pagi (Anda)", true),
        ShiftScheduleItem("Besok", "21 Des 2026", "15.00–23.00 WIB", "Shift Siang · Tim B"),
        ShiftScheduleItem("Selasa", "22 Des 2026", "23.00–07.00 WIB", "Shift Malam · Tim C")
    )

    val cleaningKpi = KpiMetrics(
        attendanceScore = 98,
        complianceScore = 94,
        qualityScore = 96,
        responseMinutes = 11
    )

    val securityKpi = KpiMetrics(
        attendanceScore = 100,
        complianceScore = 95,
        qualityScore = 96,
        responseMinutes = 9
    )

    fun resolveUserByNip(nipInput: String): UserProfile? {
        val cleaned = nipInput.trim().uppercase(Locale.getDefault())
        return when {
            cleaned.startsWith("CS") -> cleaningUser
            cleaned.startsWith("S0") || cleaned.startsWith("SEC") -> securityUser
            cleaned.isEmpty() -> null
            else -> cleaningUser
        }
    }

    fun toggleCheckIn(division: Division) {
        val timeNow = currentTimeWib()
        val targetFlow = if (division == Division.CLEANING) _cleaningAttendance else _securityAttendance
        targetFlow.update { current ->
            if (current.isCheckedIn) {
                current.copy(isCheckedIn = false, checkInTime = null)
            } else {
                current.copy(isCheckedIn = true, checkInTime = timeNow)
            }
        }
    }

    fun toggleChecklistItem(taskId: String, itemId: String) {
        _cleaningTasks.update { tasks ->
            tasks.map { task ->
                if (task.id != taskId) task
                else task.copy(
                    checklist = task.checklist.map { item ->
                        if (item.id == itemId) item.copy(isChecked = !item.isChecked) else item
                    },
                    status = if (task.status == TaskStatus.PENDING) TaskStatus.IN_PROGRESS else task.status
                )
            }
        }
    }

    fun completeCleaningTask(taskId: String, note: String) {
        val timeNow = currentTimeWib()
        val completedTask = _cleaningTasks.value.find { it.id == taskId } ?: return
        _cleaningTasks.update { tasks ->
            tasks.map { task ->
                if (task.id != taskId) task
                else task.copy(
                    status = TaskStatus.DONE,
                    completedAt = timeNow,
                    note = note.ifBlank { "Area dibersihkan sesuai SOP dan siap diperiksa." },
                    checklist = task.checklist.map { it.copy(isChecked = true) }
                )
            }
        }
        val newLog = ExecutionLogItem(
            id = "EX-${System.currentTimeMillis() % 10000}",
            dateLabel = "20 Des 2026",
            timeLabel = timeNow,
            qrCode = completedTask.qrCode,
            locationName = completedTask.title,
            division = Division.CLEANING,
            summary = note.ifBlank { "Pembersihan selesai dan foto bukti terkirim (simulasi)." },
            checklistDone = completedTask.checklist.size,
            checklistTotal = completedTask.checklist.size,
            verificationStatus = VerificationStatus.PENDING
        )
        _executionLogs.update { listOf(newLog) + it }
    }

    fun scanPatrolCheckpoint(patrolId: String) {
        val timeNow = currentTimeWib()
        val target = _securityPatrols.value.find { it.id == patrolId } ?: return
        if (target.status == TaskStatus.DONE) return
        _securityPatrols.update { list ->
            list.map { item ->
                if (item.id != patrolId) item
                else item.copy(
                    status = TaskStatus.DONE,
                    completedAt = timeNow,
                    checklist = item.checklist.map { it.copy(isChecked = true) }
                )
            }
        }
        val newLog = ExecutionLogItem(
            id = "PT-${System.currentTimeMillis() % 10000}",
            dateLabel = "20 Des 2026",
            timeLabel = timeNow,
            qrCode = target.qrCode,
            locationName = target.title,
            division = Division.SECURITY,
            summary = "Patroli QR tercatat dan kondisi titik aman.",
            checklistDone = target.checklist.size,
            checklistTotal = target.checklist.size,
            verificationStatus = VerificationStatus.APPROVED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = timeNow
        )
        _executionLogs.update { listOf(newLog) + it }
    }

    fun addGuestEntry(name: String, originAndPurpose: String, badgeNumber: String) {
        val timeNow = currentTimeWib()
        val entry = GuestLogEntry(
            id = "TM-${System.currentTimeMillis() % 10000}",
            visitorName = name.trim(),
            originAndPurpose = originAndPurpose.trim(),
            badgeNumber = badgeNumber.trim().ifBlank { "VP-${(10..99).random()}" },
            checkInTime = timeNow,
            status = GuestStatus.INSIDE
        )
        _guestLogs.update { listOf(entry) + it }
    }

    fun checkOutGuest(guestId: String) {
        val timeNow = currentTimeWib()
        _guestLogs.update { list ->
            list.map { entry ->
                if (entry.id != guestId) entry
                else entry.copy(status = GuestStatus.OUT, checkOutTime = timeNow)
            }
        }
    }

    fun submitIncident(title: String, location: String, priority: IncidentPriority, description: String) {
        val timeNow = currentTimeWib()
        val ticket = IncidentTicket(
            id = "INC-${System.currentTimeMillis() % 10000}",
            title = title.trim(),
            location = location.trim(),
            priority = priority,
            description = description.trim(),
            reportedAt = timeNow,
            isResolved = false
        )
        _incidentTickets.update { listOf(ticket) + it }
    }

    private fun currentTimeWib(): String {
        val formatter = SimpleDateFormat("HH.mm", Locale.getDefault())
        return "${formatter.format(Date())} WIB"
    }

    private fun initialCleaningTasks(): List<CheckpointTask> = listOf(
        CheckpointTask(
            id = "cs-1",
            qrCode = "RKU-001",
            title = "R. Kerja Subbag Umum",
            area = "Lantai 1 · Sayap Barat",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "07.05–07.25 WIB",
            slaMinutes = 20,
            status = TaskStatus.DONE,
            completedAt = "07.22 WIB",
            checklist = listOf(
                ChecklistItem("c1", "Membersihkan meja dan peralatan kerja", true),
                ChecklistItem("c2", "Menyapu dan mengepel lantai", true),
                ChecklistItem("c3", "Mengosongkan tempat sampah", true),
                ChecklistItem("c4", "Menata kembali kursi dan merapikan area", true)
            )
        ),
        CheckpointTask(
            id = "cs-2",
            qrCode = "TLT-001",
            title = "Toilet Lantai 1",
            area = "Lantai 1 · Area Publik",
            division = Division.CLEANING,
            frequency = TaskFrequency.HOURLY,
            scheduleWindow = "08.00–08.15 WIB",
            slaMinutes = 15,
            status = TaskStatus.DONE,
            completedAt = "08.12 WIB",
            checklist = listOf(
                ChecklistItem("c5", "Membersihkan wastafel dan cermin", true),
                ChecklistItem("c6", "Membersihkan kloset dan urinoir", true),
                ChecklistItem("c7", "Memastikan lantai kering dan tidak licin", true),
                ChecklistItem("c8", "Mengisi ulang sabun tangan dan tisu", true)
            )
        ),
        CheckpointTask(
            id = "cs-3",
            qrCode = "KDR-001",
            title = "Koridor Lantai 1",
            area = "Lantai 1 · Jalur Utama",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "08.30–08.50 WIB",
            slaMinutes = 20,
            status = TaskStatus.IN_PROGRESS,
            checklist = listOf(
                ChecklistItem("c9", "Membersihkan debu pada pegangan dan lis", true),
                ChecklistItem("c10", "Menyapu area koridor depan hingga belakang", false),
                ChecklistItem("c11", "Mengepel lantai dengan cairan pembersih", false),
                ChecklistItem("c12", "Memasang tanda lantai basah bila perlu", false)
            )
        ),
        CheckpointTask(
            id = "cs-4",
            qrCode = "RPT-001",
            title = "Ruang Rapat Utama",
            area = "Lantai 2 · Sayap Timur",
            division = Division.CLEANING,
            frequency = TaskFrequency.DAILY,
            scheduleWindow = "09.00–09.25 WIB",
            slaMinutes = 25,
            status = TaskStatus.PENDING,
            checklist = listOf(
                ChecklistItem("c13", "Mengelap meja rapat dan kursi", false),
                ChecklistItem("c14", "Membersihkan layar presentasi dan podium", false),
                ChecklistItem("c15", "Menyapu dan mengepel seluruh lantai", false),
                ChecklistItem("c16", "Memastikan tempat sampah kosong", false)
            )
        ),
        CheckpointTask(
            id = "cs-5",
            qrCode = "PNT-001",
            title = "Pantry & Dapur",
            area = "Lantai 1 · Sayap Timur",
            division = Division.CLEANING,
            frequency = TaskFrequency.HOURLY,
            scheduleWindow = "10.00–10.15 WIB",
            slaMinutes = 15,
            status = TaskStatus.REJECTED,
            note = "Wastafel masih tampak sisa sabun dan area dispenser belum dilap.",
            checklist = listOf(
                ChecklistItem("c17", "Membersihkan bak cuci piring dan kran", true),
                ChecklistItem("c18", "Mengelap meja pantry dan dispenser", false),
                ChecklistItem("c19", "Membuang sampah basah dan ganti plastik", true)
            )
        )
    )

    private fun initialSecurityPatrols(): List<CheckpointTask> = listOf(
        CheckpointTask(
            id = "sec-1",
            qrCode = "GRT-001",
            title = "Gerbang Utama",
            area = "Akses Depan Kantor",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "07.00–07.15 WIB",
            slaMinutes = 15,
            status = TaskStatus.DONE,
            completedAt = "07.12 WIB",
            checklist = listOf(
                ChecklistItem("s1", "Kunci dan palang gerbang berfungsi normal", true),
                ChecklistItem("s2", "Penerangan pos jaga aman", true)
            )
        ),
        CheckpointTask(
            id = "sec-2",
            qrCode = "PRK-002",
            title = "Area Parkir",
            area = "Halaman Depan & Samping",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "07.15–07.30 WIB",
            slaMinutes = 15,
            status = TaskStatus.DONE,
            completedAt = "07.25 WIB",
            checklist = listOf(
                ChecklistItem("s3", "Kendaraan terparkir rapi sesuai jalur", true),
                ChecklistItem("s4", "Tidak ada kendaraan mencurigakan", true)
            )
        ),
        CheckpointTask(
            id = "sec-3",
            qrCode = "KOR-101",
            title = "Koridor Lantai 1",
            area = "Gedung Utama · Lantai 1",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "09.00–09.15 WIB",
            slaMinutes = 15,
            status = TaskStatus.PENDING,
            checklist = listOf(
                ChecklistItem("s5", "Pintu ruangan terkunci atau terpantau", false),
                ChecklistItem("s6", "Panel listrik dan APAR dalam kondisi baik", false)
            )
        ),
        CheckpointTask(
            id = "sec-4",
            qrCode = "SRV-004",
            title = "Ruang Server",
            area = "Lantai 2 · Akses Terbatas",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "09.15–09.30 WIB",
            slaMinutes = 15,
            status = TaskStatus.PENDING,
            checklist = listOf(
                ChecklistItem("s7", "Segel pintu ruang server utuh", false),
                ChecklistItem("s8", "Suhu dan pendingin ruangan normal", false)
            )
        ),
        CheckpointTask(
            id = "sec-5",
            qrCode = "HLM-003",
            title = "Halaman Belakang & Genset",
            area = "Sisi Belakang Gedung",
            division = Division.SECURITY,
            frequency = TaskFrequency.PATROL_2H,
            scheduleWindow = "09.30–09.45 WIB",
            slaMinutes = 15,
            status = TaskStatus.PENDING,
            checklist = listOf(
                ChecklistItem("s9", "Pagar keliling aman dan utuh", false),
                ChecklistItem("s10", "Kran air dan rumah genset terkunci", false)
            )
        )
    )

    private fun initialExecutionLogs(): List<ExecutionLogItem> = listOf(
        ExecutionLogItem(
            id = "EX-104",
            dateLabel = "20 Des 2026",
            timeLabel = "08.12 WIB",
            qrCode = "TLT-001",
            locationName = "Toilet Lantai 1",
            division = Division.CLEANING,
            summary = "Pemeriksaan rutin per jam, sabun & tisu terisi ulang.",
            checklistDone = 4,
            checklistTotal = 4,
            verificationStatus = VerificationStatus.APPROVED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = "08.18 WIB"
        ),
        ExecutionLogItem(
            id = "EX-103",
            dateLabel = "20 Des 2026",
            timeLabel = "07.45 WIB",
            qrCode = "PNT-001",
            locationName = "Pantry & Dapur",
            division = Division.CLEANING,
            summary = "Pembersihan pagi area dapur.",
            checklistDone = 2,
            checklistTotal = 3,
            verificationStatus = VerificationStatus.REJECTED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = "07.58 WIB",
            rejectionReason = "Wastafel masih tampak sisa sabun dan area dispenser belum dilap."
        ),
        ExecutionLogItem(
            id = "EX-102",
            dateLabel = "20 Des 2026",
            timeLabel = "07.22 WIB",
            qrCode = "RKU-001",
            locationName = "R. Kerja Subbag Umum",
            division = Division.CLEANING,
            summary = "General cleaning pagi selesai tepat waktu.",
            checklistDone = 4,
            checklistTotal = 4,
            verificationStatus = VerificationStatus.APPROVED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = "07.28 WIB"
        ),
        ExecutionLogItem(
            id = "PT-202",
            dateLabel = "20 Des 2026",
            timeLabel = "07.25 WIB",
            qrCode = "PRK-002",
            locationName = "Area Parkir",
            division = Division.SECURITY,
            summary = "Rute parkir depan dan samping aman terkendali.",
            checklistDone = 2,
            checklistTotal = 2,
            verificationStatus = VerificationStatus.APPROVED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = "07.30 WIB"
        ),
        ExecutionLogItem(
            id = "PT-201",
            dateLabel = "20 Des 2026",
            timeLabel = "07.12 WIB",
            qrCode = "GRT-001",
            locationName = "Gerbang Utama",
            division = Division.SECURITY,
            summary = "Pengecekan palang gerbang dan serah terima kunci.",
            checklistDone = 2,
            checklistTotal = 2,
            verificationStatus = VerificationStatus.APPROVED,
            verifiedBy = "Andi Pratama, S.E.",
            verifiedAt = "07.16 WIB"
        )
    )

    private fun initialGuestLogs(): List<GuestLogEntry> = listOf(
        GuestLogEntry(
            id = "TM-03",
            visitorName = "Siti Rahma",
            originAndPurpose = "Mahasiswa · Observasi data statistik",
            badgeNumber = "VP-14",
            checkInTime = "10.02 WIB",
            status = GuestStatus.INSIDE
        ),
        GuestLogEntry(
            id = "TM-02",
            visitorName = "Dedi Kurniawan",
            originAndPurpose = "Mitra · Serah dokumen laporan",
            badgeNumber = "VP-12",
            checkInTime = "09.15 WIB",
            status = GuestStatus.INSIDE
        ),
        GuestLogEntry(
            id = "TM-01",
            visitorName = "Rina Wulandari",
            originAndPurpose = "BPS Provinsi · Koordinasi sensus",
            badgeNumber = "VP-08",
            checkInTime = "08.05 WIB",
            checkOutTime = "09.40 WIB",
            status = GuestStatus.OUT
        )
    )

    private fun initialIncidents(): List<IncidentTicket> = listOf(
        IncidentTicket(
            id = "INC-011",
            title = "Lampu koridor mati",
            location = "Koridor Lantai 2 (QR-014)",
            priority = IncidentPriority.LOW,
            description = "Satu lampu LED di sisi barat tidak menyala saat patroli pagi.",
            reportedAt = "08.20 WIB",
            isResolved = false
        )
    )
}
