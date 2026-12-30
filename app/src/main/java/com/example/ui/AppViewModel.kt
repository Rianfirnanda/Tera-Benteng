package com.example.ui

import com.example.data.firebase.TaskStatusDoc
import java.util.Date
import java.io.IOException
import com.google.firebase.Timestamp
import com.example.data.firebase.Outbox
import com.example.data.Handover
import com.example.data.OutboxStore
import com.example.data.OutboxItem
import com.example.ui.screens.SosResult
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withTimeoutOrNull
import com.example.data.firebase.RoleDoc
import com.example.data.PrivateInfo
import com.example.push.ShiftReminders
import kotlinx.coroutines.flow.collectLatest
import com.example.data.WorkRecords
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.runningReduce
import android.content.Context
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AttendanceState
import com.example.data.BroadcastNotification
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GuestLogEntry
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.TaskDraft
import com.example.data.TaskDraftStore
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.WorkTime
import com.example.data.firebase.AttendanceLogDoc
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.FirestoreErrorHandler
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.data.firebase.StorageUploadHelper
import com.example.push.PushTokens
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.CrashReportStore
import com.example.utils.LocationHelper
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

private const val TAG = "SipantauViewModel"
private const val STOP_TIMEOUT_MILLIS = 5_000L
private const val LOADING_LIMIT_MILLIS = 8_000L

sealed interface ProfileSessionState {
    data object Loading : ProfileSessionState
    data object NeedsOnboarding : ProfileSessionState
    data class Ready(val profile: UserProfile) : ProfileSessionState
    data class Error(val message: String) : ProfileSessionState
}

/** Menggabungkan titik QR dengan laporan terakhir yang masih berlaku, dan pekerjaan yang belum dikirim. */
fun buildTasks(
    checkpoints: List<CheckpointDoc>,
    logs: List<ExecutionLogDoc>,
    drafts: Map<String, TaskDraft>,
    nowMillis: Long = System.currentTimeMillis(),
    team: List<TaskStatusDoc> = emptyList(),
    userId: String = ""
): List<CheckpointTask> {
    val latest = logs.groupBy { it.checkpointId }
        .mapValues { (_, l) -> l.maxByOrNull { it.madeAt ?: nowMillis } }
    val byPoint = team.filter { it.userId != userId }.associateBy { it.checkpointId }
    return checkpoints.filter { it.assignees.isEmpty() || userId.isEmpty() || userId in it.assignees }.map { cp ->
        val frequency = runCatching { TaskFrequency.valueOf(cp.frequency) }.getOrDefault(TaskFrequency.DAILY)
        val log = latest[cp.id]?.takeIf {
            WorkTime.isStillValid(
                frequency, it.verificationStatus == "REJECTED", it.madeAt ?: nowMillis, nowMillis
            )
        }
        val draft = drafts[cp.id]
        // Rekan sudah mengerjakan dan laporannya masih berlaku: terkunci. Bila laporannya ditolak, terbuka lagi untuk semua.
        val mate = byPoint[cp.id]?.takeIf {
            cp.claimMode != "EACH" && it.status != "REJECTED" && WorkTime.isStillValid(frequency, false, it.madeAt?.toDate()?.time ?: 0L, nowMillis)
        }
        if (mate != null && (log == null || log.verificationStatus == "REJECTED")) {
            return@map cp.toDomain().copy(status = TaskStatus.DONE, completedAt = mate.timeLabel, doneBy = mate.userName.ifBlank { "petugas lain" })
        }
        cp.toDomain(
            currentLog = log,
            draftCheckedIds = draft?.checkedItemIds.orEmpty(),
            draftBeforePath = draft?.beforePhotoPath,
            draftAfterPath = draft?.afterPhotoPath
        )
    }
}

/** Absen hari ini, atau shift malam yang masih berjalan dari kemarin. */
fun currentAttendance(logs: List<AttendanceLogDoc>, nowMillis: Long = System.currentTimeMillis()): AttendanceLogDoc? {
    val today = WorkTime.dateKey(nowMillis)
    return logs.firstOrNull { it.dateKey == today } ?: logs.firstOrNull {
        it.status == "CHECKED_IN" &&
            nowMillis - (it.madeAt ?: nowMillis) < WorkTime.OPEN_SHIFT_MILLIS
    }
}

private fun OutboxItem.text(field: String) = fields[field]?.toString().orEmpty()
private fun OutboxItem.number(field: String) = (fields[field] as? Number)?.toLong() ?: 0L

fun withQueuedReports(logs: List<ExecutionLogDoc>, queued: List<OutboxItem>): List<ExecutionLogDoc> {
    val known = logs.mapTo(mutableSetOf()) { it.id }
    return queued.filter { it.collection == "execution_logs" && it.docId !in known }.reversed().map { q ->
        ExecutionLogDoc(
            id = q.docId, userId = q.uid, userName = q.text("userName"), nip = q.text("nip"), checkpointId = q.text("checkpointId"),
            dateKey = q.text("dateKey"), dateLabel = q.text("dateLabel"), timeLabel = q.text("timeLabel"), qrCode = q.text("qrCode"),
            locationName = q.text("locationName"), division = q.text("division"), summary = q.text("summary"),
            checklistDone = q.number("checklistDone"), checklistTotal = q.number("checklistTotal"), proofMode = q.text("proofMode"),
            beforePhotoRef = q.photos["beforePhotoRef"], afterPhotoRef = q.photos["afterPhotoRef"], gpsLabel = q.text("gpsLabel").ifBlank { null },
            startTimeLabel = q.text("startTimeLabel").ifBlank { null }, createdAt = Timestamp(Date(q.capturedAt))
        )
    } + logs
}

fun withQueuedAttendance(logs: List<AttendanceLogDoc>, queued: List<OutboxItem>): List<AttendanceLogDoc> {
    val mine = queued.filter { it.collection == "attendance_logs" }
    val known = logs.mapTo(mutableSetOf()) { it.id }
    val all = mine.filter { !it.completes && it.docId !in known }.map { q ->
        AttendanceLogDoc(
            id = q.docId, userId = q.uid, userName = q.text("userName"), nip = q.text("nip"), division = q.text("division"), dateKey = q.text("dateKey"),
            dateLabel = q.text("dateLabel"), checkInTimeLabel = q.text("checkInTimeLabel"), gpsDistanceMeters = q.number("gpsDistanceMeters"),
            insideGeofence = true, selfieRef = q.photos["selfieRef"], createdAt = Timestamp(Date(q.capturedAt))
        )
    } + logs
    return all.map { a ->
        mine.firstOrNull { it.completes && it.docId == a.id }?.let { a.copy(status = "CHECKED_OUT", checkOutTimeLabel = it.text("checkOutTimeLabel")) } ?: a
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SipantauSessionViewModel(
    private val repository: SipantauFirestoreRepository,
    private val appContext: Context,
    private val currentUserId: String,
    private val userEmail: String,
    val deviceId: String
) : ViewModel() {

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private val _isSavingProfile = MutableStateFlow(false)
    val isSavingProfile: StateFlow<Boolean> = _isSavingProfile.asStateFlow()

    private val _profileFormError = MutableStateFlow<String?>(null)
    val profileFormError: StateFlow<String?> = _profileFormError.asStateFlow()

    /** Null bila tidak ada pengiriman; 0..1 saat foto diunggah. */
    private val _uploadProgress = MutableStateFlow<Float?>(null)
    val uploadProgress: StateFlow<Float?> = _uploadProgress.asStateFlow()

    private val _liveGpsReading = MutableStateFlow(LocationHelper.readCachedGpsStatus(appContext))
    val liveGpsReading: StateFlow<LiveGpsReading> = _liveGpsReading.asStateFlow()

    private val draftStore = TaskDraftStore(appContext, currentUserId)
    private val _drafts = MutableStateFlow(draftStore.load())
    val drafts: StateFlow<Map<String, TaskDraft>> = _drafts.asStateFlow()

    private val _readVersion = MutableStateFlow(0)

    /** Tugas per jam harus terbuka lagi sendiri walau tidak ada data baru. */
    private val minuteTicker: Flow<Long> = flow {
        while (true) {
            emit(System.currentTimeMillis())
            delay(30_000L)
        }
    }

    private fun <T> Flow<List<T>>.orEmptyOnError(label: String): Flow<List<T>> = catch { error ->
        if (error is CancellationException) throw error
        Log.w(TAG, "Gagal memantau $label", error)
        emit(emptyList())
    }

    private fun <T> Flow<T>.state(initial: T): StateFlow<T> =
        stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS), initial)

    /** Daftar peran baru boleh dibaca setelah akun disetujui. */
    private val roles: Flow<Map<String, RoleDoc>> = repository.observeUserProfile(currentUserId)
        .map { it?.status == "ACTIVE" }.catch { emit(false) }.distinctUntilChanged()
        .flatMapLatest { active ->
            if (!active) flowOf(emptyMap())
            else repository.observeRoles().catch { e ->
                if (e is CancellationException) throw e
                Log.w(TAG, "Gagal memuat peran", e)
                emit(emptyMap())
            }
        }

    val profileState: StateFlow<ProfileSessionState> = combine(repository.observeUserProfile(currentUserId), roles) { doc, roles ->
            if (doc == null) ProfileSessionState.NeedsOnboarding else ProfileSessionState.Ready(doc.toDomain(roles))
        }
        .map<ProfileSessionState, ProfileSessionState> { it }
        .catch { error ->
            if (error is CancellationException) throw error
            Log.w(TAG, "Gagal memuat profil", error)
            emit(ProfileSessionState.Error(FirestoreErrorHandler.friendlyMessage(error)))
        }
        .state(ProfileSessionState.Loading)

    private data class Access(val division: Division, val isField: Boolean)

    /** Null sampai akun disetujui; server juga menolak data untuk akun yang belum aktif. */
    private val access: Flow<Access?> = profileState.map { state ->
        (state as? ProfileSessionState.Ready)?.profile?.takeIf { it.isActive }?.let { Access(it.division, it.isField) }
    }.distinctUntilChanged()

    private val loadedParts = MutableStateFlow(emptySet<String>())

    private fun <T> forOfficer(label: String, build: (Division) -> Flow<List<T>>): StateFlow<List<T>> =
        access.flatMapLatest { a ->
            if (a == null || !a.isField) flowOf(emptyList()) else build(a.division).orEmptyOnError(label).onEach { loadedParts.update { it + label } }
        }.state(emptyList())

    /** Kiriman yang masih di HP ikut ditampilkan, supaya pekerjaan yang sama tidak diulang saat tidak ada internet. */
    private val queued = Outbox.pending.map { list -> list.filter { it.uid == currentUserId } }
    val waitingCount: StateFlow<Int> = queued.map { it.size }.state(0)

    private val rawAttendance = forOfficer("absensi") { combine(repository.observeAttendanceLogs(currentUserId), queued, ::withQueuedAttendance) }
    private val rawLogs = forOfficer("laporan") { combine(repository.observeExecutionLogs(currentUserId), queued, ::withQueuedReports) }
    val handovers: StateFlow<List<Handover>> = forOfficer("serah terima") { d ->
        if (d == Division.SECURITY) repository.observeHandovers().map { l -> l.map { it.toDomain() } } else flowOf(emptyList())
    }
    private val rawCheckpoints = forOfficer("titik QR") { repository.observeCheckpoints(it) }
    private val rawTeam = forOfficer("pekerjaan rekan") { repository.observeTaskStatus(it) }
    private val rawGuests = forOfficer("buku tamu") { d ->
        if (d == Division.SECURITY) repository.observeGuestLogs() else flowOf(emptyList())
    }
    private val rawIncidents = forOfficer("kejadian") { repository.observeIncidentTickets(currentUserId) }
    private val rawShifts = forOfficer("jadwal") { repository.observeShiftSchedules(currentUserId) }

    val attendanceState: StateFlow<AttendanceState> = combine(rawAttendance, minuteTicker) { logs, now ->
        currentAttendance(logs, now)?.toDomain(repository.todayDateLabel()) ?: AttendanceState()
    }.state(AttendanceState())

    val checkpointTasks: StateFlow<List<CheckpointTask>> =
        combine(rawCheckpoints, rawLogs, _drafts, minuteTicker, rawTeam) { points, logs, drafts, now, team -> buildTasks(points, logs, drafts, now, team, currentUserId) }.state(emptyList())

    /** Benar sampai absen, laporan, dan titik terbaca, supaya Beranda tidak sempat menulis "belum absen" yang keliru. */
    val isLoading: StateFlow<Boolean> = merge(
        loadedParts.map { !it.containsAll(setOf("absensi", "laporan", "titik QR")) },
        // Internet mati total: jangan menahan pengguna di tanda memuat.
        flow { delay(LOADING_LIMIT_MILLIS); emit(false) }
    ).runningReduce { loading, next -> loading && next }.state(true)

    val executionLogs: StateFlow<List<ExecutionLogItem>> = rawLogs.map { l -> l.map { it.toDomain() } }.state(emptyList())
    val guestLogs: StateFlow<List<GuestLogEntry>> = rawGuests.map { l -> l.map { it.toDomain() } }.state(emptyList())
    val incidentTickets: StateFlow<List<IncidentTicket>> =
        rawIncidents.map { l -> l.map { it.toDomain() } }.state(emptyList())

    val shiftSchedules: StateFlow<List<ShiftScheduleItem>> = rawShifts.map { list ->
        list.map { it.toDomain(repository.todayDateKey()) }
            .filter { it.dateKey.isNotEmpty() }
            .sortedBy { it.dateKey }
            .map { it.copy(dayLabel = WorkTime.labelForKey(it.dateKey)) }
    }.state(emptyList())

    val privateInfo: StateFlow<PrivateInfo> = access.flatMapLatest { a ->
        if (a == null || !a.isField) flowOf(PrivateInfo())
        else repository.observePrivate(currentUserId).map { it?.toDomain() ?: PrivateInfo() }.catch { e ->
            if (e is CancellationException) throw e
            Log.w(TAG, "Gagal memuat data pribadi", e)
            emit(PrivateInfo())
        }
    }.state(PrivateInfo())

    suspend fun savePrivate(info: PrivateInfo): Result<Unit> =
        submit("Data pribadi tersimpan") { repository.savePrivate(currentUserId, info.nik, info.birth, info.phone, info.address) }

    suspend fun saveProfilePhoto(localPath: String): Result<Unit> {
        val old = profile()?.photoRef
        return submit("Foto profil diganti") {
            repository.saveProfilePhoto(currentUserId, upload(StorageUploadHelper.Folder.PROFILES, localPath)!!)
        }.onSuccess { StorageUploadHelper.discard(old) }
    }

    suspend fun removeProfilePhoto(): Result<Unit> {
        val old = profile()?.photoRef
        return submit("Foto profil dihapus") { repository.saveProfilePhoto(currentUserId, "") }.onSuccess { StorageUploadHelper.discard(old) }
    }

    init {
        // Pengingat mengikuti jadwal dan absen terbaru; dipasang ulang hanya bila rencananya berubah.
        viewModelScope.launch {
            combine(rawShifts, rawAttendance, loadedParts) { _, _, parts -> parts }.collectLatest { parts ->
                if (!parts.containsAll(setOf("jadwal", "absensi"))) return@collectLatest
                val attendance = currentAttendance(rawAttendance.value)?.toDomain("") ?: AttendanceState()
                ShiftReminders.apply(appContext, ShiftReminders.plan(rawShifts.value.map { it.toDomain(repository.todayDateKey()) }, attendance))
            }
        }
    }

    /** Swafoto absen terbaru, dipakai sebagai foto petugas. */
    val avatar: StateFlow<String?> = rawAttendance.map { days -> days.firstNotNullOfOrNull { it.selfieRef?.ifBlank { null } } }.state(null)

    val workRecords: StateFlow<WorkRecords> = combine(rawAttendance, shiftSchedules, executionLogs, incidentTickets) { days, shifts, reports, incidents ->
        WorkRecords(days.mapTo(mutableSetOf()) { it.dateKey }, shifts, reports, incidents)
    }.state(WorkRecords())

    val broadcastNotifications: StateFlow<List<BroadcastNotification>> = access.flatMapLatest { a ->
        if (a == null) flowOf(emptyList())
        else repository.observeBroadcastNotifications().map { docs ->
            // Pengirim ikut menerima pengumumannya sendiri, walau ditujukan ke unit lain.
            docs.mapNotNull { doc -> runCatching { doc.toDomain() }.getOrNull()?.takeIf { doc.senderUid == currentUserId || it.matchesDivision(a.division) } }
                .take(50)
        }.orEmptyOnError("pengumuman")
    }.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val unreadBroadcastCount: StateFlow<Int> = combine(broadcastNotifications, _readVersion) { items, _ ->
        val read = BroadcastNotificationHelper.getReadIds(appContext)
        items.count { it.id !in read }
    }.state(0)

    init {
        viewModelScope.launch {
            access.flatMapLatest { if (it == null) flowOf(null) else repository.observeOfficeGeofenceConfig() }
                .catch { Log.w(TAG, "Lokasi kantor gagal dimuat", it) }
                .collect { cfg ->
                    if (cfg != null) {
                        OfficeConfig.updateFromRemote(cfg.latitude, cfg.longitude, cfg.geofenceRadiusMeters, cfg.siteName)
                    }
                }
        }
        viewModelScope.launch {
            Outbox.load(appContext)
            if (Outbox.pending.value.isNotEmpty()) {
                Outbox.schedule(appContext)
                Outbox.flush(appContext, currentUserId).forEach { (item, outcome) -> if (outcome is OutboxStore.Outcome.Rejected) Outbox.notifyRejected(appContext, item) }
            }
        }
        viewModelScope.launch { broadcastNotifications.collect { deliverBroadcasts(it) } }
        viewModelScope.launch {
            access.first { it != null }
            PushTokens.register(appContext)
        }
        viewModelScope.launch(Dispatchers.IO) { _drafts.collect(draftStore::save) }
        viewModelScope.launch(Dispatchers.IO) { syncLegacyPhotos() }
    }

    private suspend fun deliverBroadcasts(list: List<BroadcastNotification>) {
        try {
            withContext(Dispatchers.IO) { BroadcastNotificationHelper.processIncoming(appContext, list) }
            _readVersion.update { it + 1 }
        } catch (e: CancellationException) {
            throw e
        } catch (t: Throwable) {
            Log.e(TAG, "Gagal menampilkan pengumuman", t)
            CrashReportStore.saveNonFatal(appContext, "deliverBroadcasts", t)
        }
    }

    /** Versi lama hanya menyimpan foto di HP. Unggah yang tersisa supaya terlihat pengawas. */
    private suspend fun syncLegacyPhotos() {
        val tried = mutableSetOf<String>()
        suspend fun move(
            key: String, folder: StorageUploadHelper.Folder, dateKey: String?, path: String?,
            save: suspend (String) -> Result<Unit>
        ) {
            if (path == null || !StorageUploadHelper.isLocalFilePath(path) || !tried.add(key)) return
            if (!File(path.removePrefix("file://")).exists()) return
            StorageUploadHelper.uploadEvidencePhoto(folder, currentUserId, dateKey, path).onSuccess { save(it) }
        }
        combine(rawLogs, rawAttendance) { logs, attendance -> logs to attendance }.collect { (logs, attendance) ->
            logs.forEach { d ->
                move("b${d.id}", StorageUploadHelper.Folder.EXECUTIONS, d.dateKey, d.beforePhotoRef) {
                    repository.updateExecutionPhotoRefs(currentUserId, d.id, beforePhotoRef = it)
                }
                move("a${d.id}", StorageUploadHelper.Folder.EXECUTIONS, d.dateKey, d.afterPhotoRef) {
                    repository.updateExecutionPhotoRefs(currentUserId, d.id, afterPhotoRef = it)
                }
            }
            attendance.forEach { d ->
                move("s${d.id}", StorageUploadHelper.Folder.ATTENDANCE, d.dateKey, d.selfieRef) {
                    repository.updateAttendanceSelfieRef(currentUserId, d.id, it)
                }
            }
        }
    }

    fun retryUndeliveredBroadcasts() {
        viewModelScope.launch { deliverBroadcasts(broadcastNotifications.value) }
    }

    fun markAllBroadcastsRead() {
        val ids = broadcastNotifications.value.map { it.id }
        viewModelScope.launch(Dispatchers.IO) {
            BroadcastNotificationHelper.markAllRead(appContext, ids)
            _readVersion.update { it + 1 }
        }
    }

    fun showMessage(text: String) { _feedbackMessage.value = text }
    fun clearFeedback() { _feedbackMessage.value = null }

    fun saveInitialProfile(nip: String, nama: String, division: Division) {
        _profileFormError.value = null
        _isSavingProfile.value = true
        viewModelScope.launch {
            repository.createUserProfile(
                userId = currentUserId, email = userEmail, nip = nip, nama = nama, division = division,
                shiftCode = "", shiftTimeRange = "", zoneName = "", supervisorName = "", deviceId = deviceId
            ).onFailure { _profileFormError.value = FirestoreErrorHandler.friendlyMessage(it) }
            _isSavingProfile.value = false
        }
    }

    suspend fun refreshLiveGps(): LiveGpsReading =
        LocationHelper.fetchLiveGpsStatus(appContext).also { _liveGpsReading.value = it }

    suspend fun refresh() {
        val ok = withTimeoutOrNull(8_000L) {
            // Tandanya tetap terlihat sebentar walau jawabannya datang seketika.
            coroutineScope { launch { delay(500L) }; runCatching { repository.refresh(currentUserId) }.onFailure { if (it is CancellationException) throw it }.isSuccess }
        } ?: false
        if (!ok) _feedbackMessage.value = "Belum tersambung. Periksa internet, lalu tarik lagi."
    }

    fun bindCurrentDevice() {
        viewModelScope.launch {
            repository.bindDeviceId(currentUserId, deviceId)
                .onFailure { _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(it) }
        }
    }

    private fun profile(): UserProfile? = (profileState.value as? ProfileSessionState.Ready)?.profile

    private fun gpsLabel(): String? = _liveGpsReading.value.takeIf { it.hasFix }
        ?.let { "${OfficeConfig.formatCoordinates(it.latitude, it.longitude)} (${it.distanceMeters} m)" }

    private class UploadFailed(message: String) : IllegalStateException(message)

    private suspend fun upload(folder: StorageUploadHelper.Folder, path: String?, from: Float = 0f, to: Float = 1f): String? {
        if (path.isNullOrBlank()) return null
        val dateKey = when (folder) {
            StorageUploadHelper.Folder.ATTENDANCE, StorageUploadHelper.Folder.EXECUTIONS -> repository.todayDateKey()
            else -> null
        }
        return StorageUploadHelper.uploadEvidencePhoto(folder, currentUserId, dateKey, path) {
            _uploadProgress.value = from + it * (to - from)
        }.getOrElse { throw UploadFailed(StorageUploadHelper.friendlyUploadError(it)) }
    }

    /** Satu jalur untuk semua pengiriman: progres, pesan berhasil, dan pesan gagal yang bisa dimengerti. */
    private suspend fun submit(success: String, block: suspend (UserProfile) -> Result<Unit>): Result<Unit> {
        val user = profile() ?: return Result.failure(IllegalStateException("Data akun belum dimuat. Coba lagi."))
        _uploadProgress.value = 0f
        return try {
            block(user).fold(
                onSuccess = {
                    _feedbackMessage.value = success
                    Result.success(Unit)
                },
                onFailure = { Result.failure(IllegalStateException(FirestoreErrorHandler.friendlyMessage(it))) }
            )
        } catch (e: UploadFailed) {
            Result.failure(e)
        } finally {
            _uploadProgress.value = null
        }
    }

    /** Disimpan di HP, lalu dikirim. Tanpa internet tetap dianggap berhasil, dengan pesan yang jujur. */
    private suspend fun queue(success: String, waiting: String = "Tersimpan di HP. Dikirim sendiri begitu ada internet.", build: suspend (UserProfile) -> OutboxItem): Result<Unit> {
        val user = profile() ?: return Result.failure(IllegalStateException("Data akun belum dimuat. Coba lagi."))
        _uploadProgress.value = 0f
        return try {
            when (val outcome = Outbox.submit(appContext, build(user)) { _uploadProgress.value = it }) {
                OutboxStore.Outcome.Sent -> { _feedbackMessage.value = success; Result.success(Unit) }
                OutboxStore.Outcome.Waiting -> { _feedbackMessage.value = waiting; Result.success(Unit) }
                is OutboxStore.Outcome.Rejected -> Result.failure(
                    IllegalStateException(if (outcome.error is IllegalArgumentException) "Foto tidak ditemukan. Ambil ulang fotonya." else FirestoreErrorHandler.friendlyMessage(outcome.error))
                )
            }
        } catch (e: IOException) {
            Result.failure(IllegalStateException("Penyimpanan HP penuh. Hapus beberapa berkas, lalu coba lagi."))
        } catch (e: IllegalStateException) {
            Result.failure(e)
        } finally {
            _uploadProgress.value = null
        }
    }

    /** Pesan bila lokasi atau jam bermasalah. Percobaan yang mencurigakan juga dilaporkan ke pengawas. */
    private fun refuse(gps: LiveGpsReading): Result<Unit>? {
        val problem = gpsProblem(gps) ?: return null
        profile()?.let { user ->
            val place = OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)
            if (gps.isMockDetected) repository.reportSecurityEvent(user, "MOCK_GPS", "Lokasi yang dikirim HP: $place")
            else if (gps.isClockWrong) repository.reportSecurityEvent(user, "CLOCK", "Jam HP menunjukkan ${repository.currentTimeWib()}")
        }
        return Result.failure(IllegalStateException(problem))
    }

    fun reportOtherDevice() {
        profile()?.let { repository.reportSecurityEvent(it, "DEVICE", "Kode HP ${deviceId.takeLast(6)}, ${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}") }
    }

    suspend fun checkIn(selfiePath: String): Result<Unit> {
        // Baca ulang lokasi tepat sebelum mengirim, bukan memakai hasil saat layar dibuka.
        val gps = refreshLiveGps()
        return refuse(gps) ?: queue("Absen masuk tersimpan") { repository.checkInItem(it, deviceId, gps, selfiePath) }
    }

    suspend fun checkOut(selfiePath: String): Result<Unit> {
        val docId = attendanceState.value.docId ?: return Result.failure(IllegalStateException("Anda belum absen masuk."))
        val gps = refreshLiveGps()
        return refuse(gps) ?: queue("Absen pulang tersimpan") { repository.checkOutItem(currentUserId, docId, gps, selfiePath) }
    }

    fun unlockTask(taskId: String) = editDraft(taskId) { it.copy(scannedAtMillis = System.currentTimeMillis()) }

    fun toggleChecklistItem(taskId: String, itemId: String) = editDraft(taskId) {
        it.copy(checkedItemIds = if (itemId in it.checkedItemIds) it.checkedItemIds - itemId else it.checkedItemIds + itemId)
    }

    private fun editDraft(taskId: String, change: (TaskDraft) -> TaskDraft) =
        _drafts.update { it + (taskId to change(it[taskId] ?: TaskDraft())) }

    fun saveTaskPhoto(task: CheckpointTask, isBefore: Boolean, file: File) {
        viewModelScope.launch {
            val saved = watermark(if (isBefore) "SEBELUM" else "SESUDAH", task.title, task.qrCode, file)
            if (saved == null) _feedbackMessage.value = "Foto gagal diproses. Ambil ulang."
            else editDraft(task.id) { if (isBefore) it.copy(beforePhotoPath = saved) else it.copy(afterPhotoPath = saved) }
        }
    }

    suspend fun watermark(badge: String, title: String, tag: String, file: File): String? {
        val gps = _liveGpsReading.value
        return withContext(Dispatchers.IO) {
            PhotoWatermarkHelper.applyPermanentWatermarkAndSave(
                context = appContext, sourceFile = file, badgeLabel = badge, locationTitle = title, qrOrTag = tag,
                latitude = gps.latitude, longitude = gps.longitude, distanceMeters = gps.distanceMeters
            )
        }
    }

    suspend fun submitTask(taskId: String, note: String): Result<Unit> {
        val task = checkpointTasks.value.firstOrNull { it.id == taskId }
            ?: return Result.failure(IllegalStateException("Tugas ini sudah dihapus atau dialihkan."))
        task.doneBy?.let { return Result.failure(IllegalStateException("Sudah dikerjakan $it. Tidak perlu dikirim lagi.")) }
        return queue("Laporan ${task.title} terkirim") { user ->
            repository.taskItem(user, task, note, gpsLabel(), _drafts.value[taskId]?.scannedAtMillis?.let { WorkTime.timeLabel(it) })
        }.onSuccess { _drafts.update { it - taskId } }
    }

    suspend fun addGuest(name: String, purpose: String, badge: String, phone: String, vehicle: String, idPhoto: String?): Result<Unit> =
        queue("$name dicatat masuk") { user -> repository.guestItem(user, name, purpose, badge, phone, vehicle, idPhoto) }

    fun checkOutGuest(guest: GuestLogEntry, rejected: Boolean = false) {
        viewModelScope.launch {
            submit("${guest.visitorName} ${if (rejected) "dicatat ditolak" else "dicatat keluar"}") { repository.checkOutGuest(currentUserId, guest.id, rejected) }
                .onFailure { _feedbackMessage.value = it.message }
        }
    }

    /** SOS tidak menunggu lokasi terlalu lama: yang terpenting sampai dulu. */
    suspend fun sendSos(): SosResult {
        val user = profile() ?: return SosResult.Failed("Data akun belum dimuat. Coba lagi.")
        withTimeoutOrNull(3_000L) { refreshLiveGps() }
        val gps = _liveGpsReading.value
        val place = when {
            !gps.hasFix -> "Lokasi belum terbaca. Area tugas: ${user.zoneName}"
            gps.isInsideGeofence -> "Di area ${OfficeConfig.activeOfficeName}, ${user.zoneName}"
            else -> "${gps.distanceMeters} m dari ${OfficeConfig.activeOfficeName}"
        }
        return try {
            val (id, arrived) = repository.sendSos(currentUserId, user.name, place, gpsLabel())
            if (arrived) SosResult.Sent(id) else SosResult.Waiting(id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "SOS gagal", e)
            SosResult.Failed("SOS gagal terkirim. Coba lagi, atau hubungi pengawas langsung.")
        }
    }

    suspend fun reportIncident(
        title: String, location: String, priority: IncidentPriority, description: String, photos: List<String>
    ): Result<Unit> {
        if (priority == IncidentPriority.SOS) {
            // Darurat dikirim dulu tanpa menunggu foto; fotonya menyusul bila berhasil diunggah.
            withTimeoutOrNull(3_000L) { refreshLiveGps() }
            var id = ""
            return queue("Laporan darurat terkirim", waiting = "Belum terkirim karena tidak ada internet. Hubungi pengawas langsung.") { user ->
                repository.incidentItem(user, title, location, priority, description, emptyList(), gpsLabel()).also { id = it.docId }
            }.onSuccess {
                photos.firstOrNull()?.let { photo ->
                    viewModelScope.launch {
                        StorageUploadHelper.uploadEvidencePhoto(StorageUploadHelper.Folder.INCIDENTS, currentUserId, null, photo)
                            .onSuccess { repository.updateIncidentPhotoRef(currentUserId, id, it) }
                    }
                }
            }
        }
        refreshLiveGps()
        return queue("Laporan kejadian terkirim") { user -> repository.incidentItem(user, title, location, priority, description, photos, gpsLabel()) }
    }

    suspend fun sendHandover(items: List<String>, note: String): Result<Unit> =
        submit("Serah terima dicatat") { repository.sendHandover(it, items, note) }

    suspend fun receiveHandover(id: String): Result<Unit> = submit("Barang jaga Anda terima") { repository.receiveHandover(it, id) }

    companion object {
        fun gpsProblem(gps: LiveGpsReading): String? = when {
            !gps.isPermissionGranted -> "Izinkan akses lokasi untuk absen."
            gps.isMockDetected -> "Matikan aplikasi lokasi palsu untuk absen."
            !gps.hasFix -> gps.sourceLabel
            gps.isClockWrong -> "Jam HP tidak sesuai. Nyalakan waktu otomatis di pengaturan HP."
            !gps.isInsideGeofence -> "Anda ${gps.distanceMeters} m dari kantor. Absen hanya bisa dalam jarak ${OfficeConfig.activeRadiusMeters.toInt()} m."
            else -> null
        }
    }
}
