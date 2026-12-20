package com.example.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        CleaningTaskEntity::class,
        AttendanceEntity::class,
        ExecutionLogEntity::class,
        SecurityPatrolEntity::class,
        GuestLogEntity::class,
        IncidentTicketEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class SipantauDatabase : RoomDatabase() {
    abstract fun sipantauDao(): SipantauDao

    companion object {
        @Volatile
        private var instance: SipantauDatabase? = null

        fun getInstance(context: Context): SipantauDatabase {
            return instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    SipantauDatabase::class.java,
                    "sipantau_bps.db"
                )
                    .fallbackToDestructiveMigration(dropAllTables = true)
                    .build()
                    .also { instance = it }
            }
        }
    }
}
