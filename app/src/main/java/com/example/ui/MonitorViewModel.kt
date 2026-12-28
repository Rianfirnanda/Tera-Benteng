package com.example.ui

import com.example.data.firebase.RoleDoc
import com.example.data.DutyWatch
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.flow
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GuestLogEntry
import com.example.data.IncidentTicket
import com.example.data.PersonToday
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.WorkTime
import com.example.data.firebase.AttendanceLogDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.FirestoreErrorHandler
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.data.firebase.UserProfileDoc
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn

fun buildPeopleToday(
    users: List<UserProfileDoc>,
    attendance: List<AttendanceLogDoc>,
    reports: List<ExecutionLogDoc>,
    nowMillis: Long = System.currentTimeMillis(),
    roles: Map<String, RoleDoc> = emptyMap()
): List<PersonToday> {
    val today = WorkTime.dateKey(nowMillis)
    val byUser = attendance.groupBy { it.userId }
    return users.filter { it.isField(roles) && it.status == "ACTIVE" }
        .sortedWith(compareBy({ it.divisi }, { it.nama }))
        .map { u ->
            val log = currentAttendance(byUser[u.id].orEmpty(), nowMillis)
            PersonToday(
                profile = u.toDomain(roles),
                checkIn = log?.checkInTimeLabel,
                checkOut = log?.checkOutTimeLabel,
                reportCount = reports.count { it.userId == u.id && it.dateKey == today },
                selfiePath = log?.selfieRef
            )
        }
}

/** Data untuk Supervisor dan Admin. */
class MonitorViewModel(
    private val repository: SipantauFirestoreRepository,
    private val staff: UserProfile
) : ViewModel() {

    private fun <T> Flow<List<T>>.live(label: String): StateFlow<List<T>?> = this
        .map<List<T>, List<T>?> { it }
        .catch { e ->
            if (e is CancellationException) throw e
            Log.w("MonitorViewModel", "Gagal memuat $label", e)
            emit(emptyList())
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    // null = masih dimuat, supaya layar tidak menampilkan angka 0 yang keliru.
    private val users = repository.observeUsers().live("petugas")
    private val attendance = repository.observeAttendanceSince(WorkTime.daysAgoKey(1)).live("absensi")
    private val recent = repository.observeReportsSince(WorkTime.daysAgoKey(7)).live("laporan")
    private val pending = repository.observePendingReports().live("laporan belum dicek")
    private val checkpointDocs = repository.observeAllCheckpoints().live("titik QR")

    private val roles = repository.observeRoles().catch { emit(emptyMap()) }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyMap())

    val people: StateFlow<List<PersonToday>?> = combine(users, attendance, recent, roles) { u, a, r, roles ->
        if (u == null || a == null) null else buildPeopleToday(u, a, r.orEmpty(), roles = roles)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    private val shiftsToday = repository.observeShiftsOn(WorkTime.dateKey()).live("jadwal")
    private val ticker = flow { while (true) { emit(System.currentTimeMillis()); delay(60_000L) } }

    val late: StateFlow<List<DutyWatch.Late>> = combine(users, attendance, shiftsToday, ticker, roles) { u, a, s, now, roles ->
        if (u == null || a == null || s == null) return@combine emptyList()
        val today = WorkTime.dateKey(now)
        DutyWatch.late(
            s.map { it.userId to it.toDomain(today) }, u.filter { it.isField(roles) && it.status == "ACTIVE" }.associate { it.id to it.nama },
            a.filter { it.dateKey == today }.map { it.userId }.toSet(), now
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    val missedPatrols: StateFlow<List<DutyWatch.Missed>> = combine(checkpointDocs, attendance, recent, ticker) { c, a, r, now ->
        if (c == null || a == null || r == null) return@combine emptyList()
        val duty = a.filter { it.status == "CHECKED_IN" }.mapNotNull { log ->
            val since = log.createdAt?.toDate()?.time ?: return@mapNotNull null
            if (now - since > WorkTime.OPEN_SHIFT_MILLIS) null
            else DutyWatch.Duty(log.userId, runCatching { Division.valueOf(log.division) }.getOrDefault(Division.CLEANING), since)
        }
        val latest = r.groupBy { it.checkpointId }.mapValues { (_, l) -> l.maxOf { it.createdAt?.toDate()?.time ?: now } }
        DutyWatch.missed(c.map { it.toDomain() }, duty, latest, now)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    /** Semua akun yang bukan petugas aktif, untuk disetujui atau diaktifkan lagi. */
    val otherAccounts: StateFlow<List<UserProfile>> = users.map { list ->
        list.orEmpty().filter { it.status != "ACTIVE" }.sortedBy { it.status != "PENDING" }.map { it.toDomain() }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    val reports: StateFlow<List<ExecutionLogItem>?> = combine(recent, pending) { r, p ->
        if (r == null || p == null) null
        else (r + p).distinctBy { it.id }.map { it.toDomain() }
            .sortedByDescending { it.createdAtMillis.takeIf { t -> t > 0 } ?: Long.MAX_VALUE }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    val incidents: StateFlow<List<IncidentTicket>?> =
        repository.observeAllIncidents().map { l -> l.map { it.toDomain() } }.live("kejadian")

    val guests: StateFlow<List<GuestLogEntry>?> =
        repository.observeGuestLogs().map { l -> l.map { it.toDomain() } }.live("buku tamu")

    val checkpoints: StateFlow<List<CheckpointTask>?> = checkpointDocs.map { l ->
        l?.sortedWith(compareBy({ it.division }, { it.routeOrder }))?.map { it.toDomain() }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    /** Titik yang sudah dikerjakan hari ini dan tidak diminta ulang, dari semua titik. */
    val progress: StateFlow<Pair<Int, Int>?> = combine(checkpointDocs, recent) { cps, logs ->
        if (cps == null || logs == null) return@combine null
        val today = WorkTime.dateKey()
        val done = logs.filter { it.dateKey == today && it.verificationStatus != VerificationStatus.REJECTED.name }
            .map { it.checkpointId }.toSet()
        cps.count { it.id in done } to cps.size
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    private fun Result<Unit>.readable(): Result<Unit> =
        recoverCatching { throw IllegalStateException(FirestoreErrorHandler.friendlyMessage(it)) }

    suspend fun accept(report: ExecutionLogItem) = repository.verifyReport(staff.userId, staff.name, report.id, null).readable()
    suspend fun askAgain(report: ExecutionLogItem, reason: String) =
        repository.verifyReport(staff.userId, staff.name, report.id, reason).readable()

    suspend fun handle(ticket: IncidentTicket) = repository.handleIncident(ticket.id, staff.name).readable()
    suspend fun resolve(ticket: IncidentTicket) = repository.resolveIncident(ticket.id).readable()

    suspend fun announce(title: String, body: String, division: Division?, urgent: Boolean) =
        repository.sendAnnouncement(staff, title, body, division, urgent).readable()

    suspend fun setStatus(user: UserProfile, status: String) = repository.updateAccount(user.userId, status = status).readable()
    suspend fun resetDevice(user: UserProfile) = repository.updateAccount(user.userId, resetDevice = true).readable()

    suspend fun addCheckpoint(
        title: String, area: String, division: Division, frequency: TaskFrequency,
        checklist: List<String>, latitude: Double?, longitude: Double?
    ): Result<Unit> {
        val existing = checkpoints.value.orEmpty()
        val order = (existing.maxOfOrNull { it.routeOrder } ?: 0) + 1
        return repository.createCheckpoint(
            userId = staff.userId,
            qrCode = autoQrCode(division, title, existing.map { it.qrCode }),
            title = title, area = area, division = division, frequency = frequency,
            scheduleWindow = "", slaMinutes = 30, proofMode = ProofMode.AFTER_ONLY, routeOrder = order,
            checklistItems = checklist, latitude = latitude, longitude = longitude,
            radiusMeters = if (latitude != null) 25 else null
        ).readable()
    }

    companion object {
        fun autoQrCode(division: Division, title: String, existing: List<String>): String {
            val name = title.uppercase().replace(Regex("[^A-Z0-9]+"), "-").trim('-').take(24).ifBlank { "TITIK" }
            val base = "AKS-${if (division == Division.SECURITY) "SEC" else "CLN"}-$name"
            return generateSequence(1) { it + 1 }.map { "$base-%02d".format(it) }.first { it !in existing }
        }
    }
}
