package com.example.data.firebase

import android.content.Context
import android.content.ContextWrapper
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.withContext

object AuthHelper {
    private const val TAG = "SipantauAuth"

    fun Context?.findActivity(): ComponentActivity? {
        var ctx = this
        while (ctx is ContextWrapper) {
            if (ctx is ComponentActivity) return ctx
            ctx = ctx.baseContext
        }
        return null
    }

    fun FirebaseAuth.authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        addAuthStateListener(listener)
        awaitClose { removeAuthStateListener(listener) }
    }

    private fun resolveWebClientId(context: Context): String? {
        val resId = context.resources.getIdentifier(
            "default_web_client_id",
            "string",
            context.packageName
        )
        if (resId == 0) return null
        return runCatching { context.getString(resId) }
            .getOrNull()
            ?.takeIf { it.isNotBlank() }
    }

    suspend fun attemptAutoSignIn(
        context: Context,
        onIdToken: (String) -> Unit
    ) {
        val activity = context.findActivity() ?: return
        val webClientId = resolveWebClientId(context) ?: return
        try {
            val credentialManager = CredentialManager.create(activity)
            val googleIdOption = GetGoogleIdOption.Builder()
                .setServerClientId(webClientId)
                .setFilterByAuthorizedAccounts(true)
                .setAutoSelectEnabled(true)
                .build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build()
            val result = credentialManager.getCredential(activity, request)
            val credential = result.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                onIdToken(googleIdTokenCredential.idToken)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: NoCredentialException) {
            // Normal when no authorized account is cached yet
        } catch (_: GetCredentialCancellationException) {
            // Silent auto sign-in cancelled by user
        } catch (e: Exception) {
            Log.d(TAG, "Silent auto sign-in skipped: ${e.message}")
        }
    }

    suspend fun launchGoogleSignIn(
        context: Context,
        onIdToken: (String) -> Unit,
        onCancelled: () -> Unit,
        onError: (String) -> Unit
    ) {
        val activity = context.findActivity()
        if (activity == null) {
            onError("Aktivitas layar tidak tersedia untuk memulai Google Sign-In.")
            return
        }
        val webClientId = resolveWebClientId(context)
        if (webClientId == null) {
            Log.e(TAG, "default_web_client_id resource missing; check app/google-services.json")
            onError("Konfigurasi Firebase (google-services.json) belum terpasang pada build ini.")
            return
        }
        val startedAt = System.currentTimeMillis()
        try {
            val credentialManager = CredentialManager.create(activity)
            val signInOption = GetSignInWithGoogleOption.Builder(webClientId)
                .build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(signInOption)
                .build()
            val result = credentialManager.getCredential(activity, request)
            val credential = result.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                val token = GoogleIdTokenCredential.createFrom(credential.data).idToken
                onIdToken(token)
            } else {
                onError("Tipe kredensial Google tidak dikenali.")
            }
        } catch (e: GetCredentialCancellationException) {
            val elapsedMs = System.currentTimeMillis() - startedAt
            Log.w(TAG, "Google Sign-In cancelled after ${elapsedMs}ms (check SHA-1 registration if unexpected)", e)
            if (elapsedMs < 1200L) {
                onError("Google Sign-In dibatalkan otomatis oleh sistem. Pastikan layanan Google Play aktif dan SHA-1 APK terdaftar di Firebase.")
            } else {
                onCancelled()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: NoCredentialException) {
            Log.w(TAG, "No Google account available", e)
            onError("Tidak ada akun Google aktif di perangkat. Tambahkan akun Google terlebih dahulu.")
        } catch (e: GetCredentialException) {
            Log.e(TAG, "Credential Manager error", e)
            onError(e.localizedMessage ?: "Gagal membuka dialog Google Sign-In.")
        } catch (e: Exception) {
            Log.e(TAG, "Unexpected sign-in error", e)
            onError(e.localizedMessage ?: "Terjadi kesalahan saat masuk dengan Google.")
        }
    }

    suspend fun signOutFully(context: Context, auth: FirebaseAuth) {
        withContext(NonCancellable) {
            auth.signOut()
            runCatching {
                CredentialManager.create(context.applicationContext)
                    .clearCredentialState(ClearCredentialStateRequest())
            }.onFailure { e ->
                Log.w(TAG, "clearCredentialState warning: ${e.message}")
            }
        }
    }
}
