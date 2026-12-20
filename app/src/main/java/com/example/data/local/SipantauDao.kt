package com.example.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface SipantauDao {

    // Cleaning Tasks
    @Query("SELECT * FROM cleaning_tasks ORDER BY sortOrder ASC")
    fun observeCleaningTasks(): Flow<List<CleaningTaskEntity>>

    @Query("SELECT COUNT(*) FROM cleaning_tasks")
    suspend fun countCleaningTasks(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCleaningTasks(tasks: List<CleaningTaskEntity>)

    @Query("SELECT * FROM cleaning_tasks WHERE id = :taskId LIMIT 1")
    suspend fun getCleaningTaskById(taskId: String): CleaningTaskEntity?

    @Update
    suspend fun updateCleaningTask(task: CleaningTaskEntity)

    // Attendance Logs
    @Query("SELECT * FROM attendance_logs WHERE id = :id LIMIT 1")
    fun observeAttendance(id: String): Flow<AttendanceEntity?>

    @Query("SELECT COUNT(*) FROM attendance_logs")
    suspend fun countAttendance(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAttendance(entity: AttendanceEntity)

    // Execution Logs
    @Query("SELECT * FROM execution_logs ORDER BY createdAtMillis DESC")
    fun observeExecutionLogs(): Flow<List<ExecutionLogEntity>>

    @Query("SELECT COUNT(*) FROM execution_logs")
    suspend fun countExecutionLogs(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertExecutionLogs(logs: List<ExecutionLogEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertExecutionLog(log: ExecutionLogEntity)

    // Security Patrols
    @Query("SELECT * FROM security_patrols ORDER BY routeOrder ASC")
    fun observeSecurityPatrols(): Flow<List<SecurityPatrolEntity>>

    @Query("SELECT COUNT(*) FROM security_patrols")
    suspend fun countSecurityPatrols(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSecurityPatrols(patrols: List<SecurityPatrolEntity>)

    @Query("SELECT * FROM security_patrols WHERE id = :patrolId LIMIT 1")
    suspend fun getSecurityPatrolById(patrolId: String): SecurityPatrolEntity?

    @Update
    suspend fun updateSecurityPatrol(patrol: SecurityPatrolEntity)

    // Guest Logs
    @Query("SELECT * FROM guest_logs ORDER BY createdAtMillis DESC")
    fun observeGuestLogs(): Flow<List<GuestLogEntity>>

    @Query("SELECT COUNT(*) FROM guest_logs")
    suspend fun countGuestLogs(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGuestLogs(guests: List<GuestLogEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGuestLog(guest: GuestLogEntity)

    @Query("SELECT * FROM guest_logs WHERE id = :guestId LIMIT 1")
    suspend fun getGuestById(guestId: String): GuestLogEntity?

    @Update
    suspend fun updateGuestLog(guest: GuestLogEntity)

    // Incident Tickets
    @Query("SELECT * FROM incident_tickets ORDER BY createdAtMillis DESC")
    fun observeIncidentTickets(): Flow<List<IncidentTicketEntity>>

    @Query("SELECT COUNT(*) FROM incident_tickets")
    suspend fun countIncidentTickets(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertIncidentTickets(tickets: List<IncidentTicketEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertIncidentTicket(ticket: IncidentTicketEntity)
}
