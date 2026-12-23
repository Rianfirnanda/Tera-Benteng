package com.example

import android.app.Application
import android.content.Context
import com.example.utils.CrashReportStore

/**
 * Installs the local crash recorder as early as possible (before ContentProviders
 * such as FirebaseInitProvider and MlKitInitProvider run) so even cold-start crashes
 * are captured locally without requiring adb/logcat.
 */
class SipantauApplication : Application() {
    override fun attachBaseContext(base: Context) {
        super.attachBaseContext(base)
        CrashReportStore.install(this)
    }
}
