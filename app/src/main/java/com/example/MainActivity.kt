package com.example

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.mutableIntStateOf
import com.example.ui.SipantauApp
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.CrashReportStore

class MainActivity : ComponentActivity() {
    private val openBroadcastSignal = mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        CrashReportStore.install(applicationContext)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (intent?.getBooleanExtra(BroadcastNotificationHelper.EXTRA_OPEN_BROADCAST_INBOX, false) == true) {
            openBroadcastSignal.intValue++
        }
        setContent {
            SipantauApp(openBroadcastInboxSignal = openBroadcastSignal.intValue)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra(BroadcastNotificationHelper.EXTRA_OPEN_BROADCAST_INBOX, false)) {
            openBroadcastSignal.intValue++
        }
    }
}
