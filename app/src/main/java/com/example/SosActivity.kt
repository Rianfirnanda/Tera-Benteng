package com.example

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.push.PushMessage
import com.example.push.Sos
import com.example.push.SosAlarm
import com.example.ui.screens.SosAlertScreen
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
import com.example.utils.BroadcastNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import java.lang.ref.WeakReference

/** Layar merah SOS di HP pengawas. Muncul di atas layar kunci. */
class SosActivity : ComponentActivity() {
    private var sos by mutableStateOf<Sos?>(null)
    private var busy by mutableStateOf(false)
    private var error by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        current = WeakReference(this)
        sos = Sos.from(intent)
        if (sos == null) return finish()
        setContent {
            SipantauTheme(ThemeMode.LIGHT) {
                sos?.let { SosAlertScreen(it, busy, error, onHandle = ::handle, onSilence = { SosAlarm.silence(applicationContext, it); finish() }) }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        Sos.from(intent)?.let { sos = it; error = null }
    }

    override fun onDestroy() {
        if (current?.get() === this) current = null
        super.onDestroy()
    }

    private fun handle() {
        val s = sos ?: return
        SosAlarm.stop(applicationContext, s.id, closeScreen = false)
        if (s.isTest) return finish()
        busy = true
        lifecycleScope.launch {
            val uid = Firebase.auth.currentUser?.uid
            val repository = SipantauFirestoreRepository(applicationContext)
            val name = uid?.let { withTimeoutOrNull(5_000L) { runCatching { repository.observeUserProfile(it).firstOrNull()?.nama }.getOrNull() } }
            val result = if (name == null) Result.failure(IllegalStateException()) else repository.handleIncident(s.id, name)
            busy = false
            result.onSuccess { openIncidents(); finish() }.onFailure { error = "Belum tercatat. Periksa internet, lalu tekan lagi." }
        }
    }

    private fun openIncidents() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) (getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager)?.requestDismissKeyguard(this, null)
        startActivity(
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(BroadcastNotificationHelper.EXTRA_OPEN_ROUTE, PushMessage.ROUTE_INCIDENTS)
        )
    }

    companion object {
        private var current: WeakReference<SosActivity>? = null

        /** Ditutup dari luar saat pengawas lain sudah menanganinya. */
        fun close(id: String) {
            current?.get()?.let { a -> if (a.sos?.id == id) a.runOnUiThread { a.finish() } }
        }
    }
}
