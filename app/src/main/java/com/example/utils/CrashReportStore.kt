package com.example.utils

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.util.Log
import com.example.BuildConfig
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Menyimpan ringkasan exception tak tertangani (uncaught crash) terakhir ke SharedPreferences
 * agar bila terjadi force close pada perangkat tertentu, pengguna/admin dapat menyalin log
 * langsung dari layar Profil atau Login tanpa memerlukan adb/logcat.
 */
object CrashReportStore {
    private const val TAG = "CrashReportStore"
    private const val PREFS_NAME = "tb_crash_diagnostics"
    private const val KEY_LAST_REPORT = "last_crash_report"
    private const val MAX_STACK_CHARS = 2500

    @Volatile
    private var installed = false

    @Synchronized
    fun install(context: Context) {
        if (installed) return
        installed = true
        val appContext = context.applicationContext ?: context
        val previousHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching {
                saveReport(appContext, thread.name, throwable)
            }.onFailure {
                Log.w(TAG, "Gagal menyimpan laporan crash", it)
            }
            previousHandler?.uncaughtException(thread, throwable)
        }
    }

    @SuppressLint("ApplySharedPref")
    private fun saveReport(context: Context, threadName: String, throwable: Throwable) {
        val sw = StringWriter()
        throwable.printStackTrace(PrintWriter(sw))
        val stack = sw.toString().take(MAX_STACK_CHARS)
        val ts = SimpleDateFormat("dd MMM yyyy HH:mm:ss", Locale.forLanguageTag("id-ID"))
            .format(Date())
        val report = buildString {
            appendLine("Waktu: $ts")
            appendLine("Versi: ${BuildConfig.VERSION_NAME} (build ${BuildConfig.VERSION_CODE})")
            appendLine("Perangkat: ${Build.MANUFACTURER} ${Build.MODEL} (API ${Build.VERSION.SDK_INT})")
            appendLine("Thread: $threadName")
            appendLine("Error: ${throwable.javaClass.name}: ${throwable.message.orEmpty()}")
            appendLine("---")
            append(stack)
        }
        // Gunakan commit() sinkron agar data tersimpan sebelum proses berhenti.
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LAST_REPORT, report)
            .commit()
    }

    @SuppressLint("ApplySharedPref")
    fun saveNonFatal(context: Context, source: String, throwable: Throwable) {
        runCatching {
            val appContext = context.applicationContext ?: context
            // Jangan menimpa laporan force close dengan gangguan kecil.
            val existing = getLastReport(appContext)
            if (existing == null || "Thread: non-fatal:" in existing) {
                saveReport(appContext, "non-fatal:$source", throwable)
            }
        }.onFailure {
            Log.w(TAG, "Gagal menyimpan log non-fatal ($source)", it)
        }
    }

    fun getLastReport(context: Context): String? = runCatching {
        (context.applicationContext ?: context)
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_LAST_REPORT, null)
            ?.takeIf { it.isNotBlank() }
    }.getOrNull()

    fun clear(context: Context) {
        runCatching {
            (context.applicationContext ?: context)
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_LAST_REPORT)
                .apply()
        }
    }
}
