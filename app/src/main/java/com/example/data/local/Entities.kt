package com.example.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "cleaning_tasks")
data class CleaningTaskEntity(
    @PrimaryKey val id: String,
    val qrCode: String,
    val title: String,
    val area: String,
    val frequencyName: String,
    val scheduleWindow: String,
    val slaMinutes: Int,
    val statusName: String,
    val completedAt: String?,
    /** Format serialized sederhana: id::label::1|id::label::0 */
    val checklistSerialized: String,
    val note: String?,
    val proofModeName: String,
    val beforePhotoPath: String?,
    val afterPhotoPath: String?,
    val sortOrder: Int
)

@Entity(tableName = "attendance_logs")
data class AttendanceEntity(
    @PrimaryKey val id: String,
    val divisionName: String,
    val isCheckedIn: Boolean,
    val checkInTime: String?,
    val dateLabel: String,
    val gpsDistanceMeters: Int,
    val isInsideGeofence: Boolean,
    val isMockLocationClean: Boolean,
    val latitude: Double,
    val longitude: Double,
    val selfiePhotoPath: String?,
    val updatedAtMillis: Long
)

@Entity(tableName = "execution_logs")
data class ExecutionLogEntity(
    @PrimaryKey val id: String,
    val dateLabel: String,
    val timeLabel: String,
    val qrCode: String,
    val locationName: String,
    val divisionName: String,
    val summary: String,
    val checklistDone: Int,
    val checklistTotal: Int,
    val verificationStatusName: String,
    val verifiedBy: String?,
    val verifiedAt: String?,
    val rejectionReason: String?,
    val beforePhotoPath: String?,
    val afterPhotoPath: String?,
    val gpsLabel: String?,
    val createdAtMillis: Long
)

@Entity(tableName = "security_patrols")
data class SecurityPatrolEntity(
    @PrimaryKey val id: String,
    val qrCode: String,
    val title: String,
    val area: String,
    val scheduleWindow: String,
    val statusName: String,
    val scannedAt: String?,
    val conditionNote: String?,
    val photoPath: String?,
    val routeOrder: Int
)

@Entity(tableName = "guest_logs")
data class GuestLogEntity(
    @PrimaryKey val id: String,
    val visitorName: String,
    val originAndPurpose: String,
    val badgeNumber: String,
    val checkInTime: String,
    val checkOutTime: String?,
    val statusName: String,
    val idCardPhotoPath: String?,
    val createdAtMillis: Long
)

@Entity(tableName = "incident_tickets")
data class IncidentTicketEntity(
    @PrimaryKey val id: String,
    val title: String,
    val location: String,
    val priorityName: String,
    val description: String,
    val reportedAt: String,
    val isResolved: Boolean,
    val photoPath: String?,
    val createdAtMillis: Long
)
