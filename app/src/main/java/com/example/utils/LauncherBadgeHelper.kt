package com.example.utils

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log

/**
 * Helper lintas launcher untuk menyimpan & menyinkronkan badge merah jumlah notifikasi
 * belum dibaca pada ikon aplikasi di layar utama (launcher).
 *
 * - Android 8+ (Pixel, OneUI, ColorOS/Realme, OxygenOS, MIUI/HyperOS): menggunakan API resmi
 *   `NotificationChannel.setShowBadge(true)` dan `NotificationCompat.Builder.setNumber(count)`
 *   (ditangani oleh BroadcastNotificationHelper) tanpa broadcast implisit atau refleksi hidden API.
 * - Android < 8 & Huawei/Honor lama: fallback best-effort.
 */
object LauncherBadgeHelper {
    private const val TAG = "LauncherBadgeHelper"
    private const val PREFS_NAME = "tb_broadcast_prefs"
    private const val KEY_BADGE_COUNT = "last_badge_count"

    fun getLastCount(context: Context): Int = runCatching {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getInt(KEY_BADGE_COUNT, 0)
    }.getOrDefault(0)

    fun updateBadgeCount(context: Context, rawCount: Int, force: Boolean = false) {
        try {
            val count = rawCount.coerceIn(0, 999)
            val appContext = context.applicationContext ?: context
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val previousCount = prefs.getInt(KEY_BADGE_COUNT, -1)
            if (!force && previousCount == count) {
                return
            }
            prefs.edit()
                .putInt(KEY_BADGE_COUNT, count)
                .apply()

            // Pada Android 8+ launcher resmi membaca badge langsung dari NotificationChannel & setNumber().
            // Hindari broadcast implisit legacy yang dapat memicu restriksi/error pada ROM modern (ColorOS/Android 14-16).
            val isHuaweiOrHonor = Build.MANUFACTURER.equals("HUAWEI", ignoreCase = true) ||
                Build.MANUFACTURER.equals("HONOR", ignoreCase = true)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !isHuaweiOrHonor) {
                return
            }

            val pkg = appContext.packageName
            val launcherClass = resolveLauncherClassName(appContext) ?: return

            if (isHuaweiOrHonor) {
                applyHuaweiBadge(appContext, pkg, launcherClass, count)
            }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                applySamsungLgBadge(appContext, pkg, launcherClass, count)
                applySonyBadge(appContext, pkg, launcherClass, count)
                applyApexNovaBadge(appContext, pkg, launcherClass, count)
            }
        } catch (t: Throwable) {
            Log.w(TAG, "Badge launcher dilewati", t)
        }
    }

    private fun resolveLauncherClassName(context: Context): String? {
        return runCatching {
            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            launchIntent?.component?.className
        }.getOrNull()
    }

    private fun applySamsungLgBadge(
        context: Context,
        pkg: String,
        className: String,
        count: Int
    ) {
        runCatching {
            val intent = Intent("android.intent.action.BADGE_COUNT_UPDATE").apply {
                putExtra("badge_count", count)
                putExtra("badge_count_package_name", pkg)
                putExtra("badge_count_class_name", className)
            }
            context.sendBroadcast(intent)
        }.onFailure { Log.d(TAG, "Samsung/LG badge skipped", it) }
    }

    private fun applySonyBadge(
        context: Context,
        pkg: String,
        className: String,
        count: Int
    ) {
        runCatching {
            val intent = Intent("com.sonyericsson.home.action.UPDATE_BADGE").apply {
                putExtra("com.sonyericsson.home.intent.extra.badge.PACKAGE_NAME", pkg)
                putExtra("com.sonyericsson.home.intent.extra.badge.ACTIVITY_NAME", className)
                putExtra("com.sonyericsson.home.intent.extra.badge.MESSAGE", count.toString())
                putExtra("com.sonyericsson.home.intent.extra.badge.SHOW_MESSAGE", count > 0)
            }
            context.sendBroadcast(intent)
        }
    }

    private fun applyHuaweiBadge(
        context: Context,
        pkg: String,
        className: String,
        count: Int
    ) {
        runCatching {
            val extra = Bundle().apply {
                putString("package", pkg)
                putString("class", className)
                putInt("badgenumber", count)
            }
            context.contentResolver.call(
                Uri.parse("content://com.huawei.android.launcher.settings/badge/"),
                "change_badge",
                null,
                extra
            )
        }
    }

    private fun applyApexNovaBadge(
        context: Context,
        pkg: String,
        className: String,
        count: Int
    ) {
        runCatching {
            val apex = Intent("com.anddoes.launcher.COUNTER_CHANGED").apply {
                putExtra("package", pkg)
                putExtra("class", className)
                putExtra("count", count)
            }
            context.sendBroadcast(apex)
        }
    }
}
