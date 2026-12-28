package com.example

import android.content.Intent
import android.os.Bundle
import androidx.fragment.app.FragmentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.mutableStateOf
import com.example.ui.OpenRequest
import com.example.ui.SipantauApp
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.CrashReportStore

class MainActivity : FragmentActivity() {
    private val openRequest = mutableStateOf(OpenRequest())

    override fun onCreate(savedInstanceState: Bundle?) {
        CrashReportStore.install(applicationContext)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // Setelah layar diputar, intent lama masih menempel; jangan buka notifikasinya lagi.
        if (savedInstanceState == null) handle(intent)
        setContent {
            SipantauApp(openRequest.value)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent?) {
        val route = intent?.getStringExtra(BroadcastNotificationHelper.EXTRA_OPEN_ROUTE)
        val inbox = intent?.getBooleanExtra(BroadcastNotificationHelper.EXTRA_OPEN_BROADCAST_INBOX, false) == true
        if (route != null || inbox) openRequest.value = OpenRequest(openRequest.value.serial + 1, route)
    }
}
