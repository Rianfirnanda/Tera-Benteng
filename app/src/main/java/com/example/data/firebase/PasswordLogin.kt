package com.example.data.firebase

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.FirebaseTooManyRequestsException
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseAuthInvalidCredentialsException
import com.google.firebase.auth.FirebaseAuthInvalidUserException
import com.google.firebase.auth.FirebaseAuthRecentLoginRequiredException
import com.google.firebase.auth.FirebaseAuthWeakPasswordException
import kotlinx.coroutines.tasks.await
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Masuk dengan ID petugas dan kata sandi, sebagai tambahan login Google.
 * Akunnya tetap dibuat lewat Google; kata sandi hanya ditempelkan ke akun itu dari halaman Profil.
 */
object PasswordLogin {
    private const val PREFS = "tb_login"
    private const val KEY_ALIAS = "tera_benteng_login"
    const val MIN_LENGTH = 8

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** ID hanya dikenali di HP yang pernah dipakai masuk, supaya daftar email tidak perlu dibuka ke umum. */
    fun rememberAccount(context: Context, nip: String, email: String) {
        if (nip.isBlank() || email.isBlank()) return
        val p = prefs(context)
        if (p.getString("email", null) != email) p.edit().remove("secret").remove("iv").apply()
        p.edit().putString("nip", nip.trim()).putString("email", email).apply()
    }

    fun savedId(context: Context): String = prefs(context).let { if (it.getBoolean("remember", true)) it.getString("nip", "").orEmpty() else "" }
    fun remembers(context: Context): Boolean = prefs(context).getBoolean("remember", true)
    fun setRemember(context: Context, on: Boolean) = prefs(context).edit().putBoolean("remember", on).apply()

    fun emailFor(context: Context, id: String): String? {
        val clean = id.trim()
        if ("@" in clean) return clean
        val p = prefs(context)
        return p.getString("email", null)?.takeIf { clean.isNotEmpty() && clean.equals(p.getString("nip", ""), ignoreCase = true) }
    }

    const val UNKNOWN_ID = "ID ini belum pernah masuk di HP ini. Tulis email Anda, atau masuk dengan Google."

    fun message(e: Throwable): String = when {
        e is FirebaseNetworkException -> "Tidak ada internet. Periksa sambungan, lalu coba lagi."
        e is FirebaseTooManyRequestsException -> "Terlalu sering mencoba. Tunggu beberapa menit."
        e is FirebaseAuthWeakPasswordException -> "Kata sandi terlalu mudah ditebak."
        e is FirebaseAuthRecentLoginRequiredException -> "Untuk keamanan, keluar dulu lalu masuk lagi dengan Google sebelum mengganti kata sandi."
        e is FirebaseAuthException && e.errorCode == "ERROR_OPERATION_NOT_ALLOWED" -> "Masuk dengan kata sandi belum diaktifkan. Pakai Masuk dengan Google."
        e is FirebaseAuthInvalidUserException || e is FirebaseAuthInvalidCredentialsException -> "ID atau kata sandi salah."
        else -> "Gagal masuk. Periksa internet, lalu coba lagi."
    }

    private suspend fun attempt(block: suspend () -> Unit): Result<Unit> = try {
        block()
        Result.success(Unit)
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.w("PasswordLogin", "gagal", e)
        Result.failure(IllegalStateException(message(e)))
    }

    suspend fun signIn(auth: FirebaseAuth, email: String, password: String) = attempt { auth.signInWithEmailAndPassword(email, password).await() }

    suspend fun sendReset(auth: FirebaseAuth, email: String) = attempt { auth.sendPasswordResetEmail(email).await() }

    fun hasPassword(auth: FirebaseAuth): Boolean = auth.currentUser?.providerData.orEmpty().any { it.providerId == EmailAuthProvider.PROVIDER_ID }

    suspend fun setPassword(auth: FirebaseAuth, password: String) = attempt {
        val user = auth.currentUser ?: error("belum masuk")
        if (hasPassword(auth)) user.updatePassword(password).await()
        else user.linkWithCredential(EmailAuthProvider.getCredential(user.email.orEmpty(), password)).await()
    }

    // Sidik jari atau wajah: kata sandi disimpan terenkripsi, dan kuncinya hanya terbuka lewat pemindai HP.

    fun canUseBiometric(context: Context): Boolean =
        runCatching { BiometricManager.from(context).canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS }.getOrDefault(false)

    fun hasBiometricLogin(context: Context): Boolean = prefs(context).contains("secret") && canUseBiometric(context)

    fun forgetBiometric(context: Context) {
        prefs(context).edit().remove("secret").remove("iv").apply()
        runCatching { KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(KEY_ALIAS) }
    }

    private fun newKey(): SecretKey = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
        init(
            KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true).build()
        )
    }.generateKey()

    private fun cipher() = Cipher.getInstance("AES/GCM/NoPadding")

    private fun prompt(activity: FragmentActivity, title: String, cipher: Cipher, onError: (String?) -> Unit, onCipher: (Cipher) -> Unit) {
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                result.cryptoObject?.cipher?.let(onCipher) ?: onError("Pemindai tidak merespons. Coba lagi.")
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                val cancelled = errorCode in listOf(BiometricPrompt.ERROR_USER_CANCELED, BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_CANCELED)
                onError(if (cancelled) null else errString.toString())
            }
        }
        BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), callback).authenticate(
            BiometricPrompt.PromptInfo.Builder().setTitle(title).setNegativeButtonText("Batal").setAllowedAuthenticators(BIOMETRIC_STRONG).build(),
            BiometricPrompt.CryptoObject(cipher)
        )
    }

    fun enableBiometric(activity: FragmentActivity, password: String, onDone: (error: String?) -> Unit) {
        runCatching {
            forgetBiometric(activity)
            val c = cipher().apply { init(Cipher.ENCRYPT_MODE, newKey()) }
            prompt(activity, "Aktifkan sidik jari atau wajah", c, { onDone(it ?: "Dibatalkan") }) { open ->
                val secret = open.doFinal(password.toByteArray())
                prefs(activity).edit().putString("secret", Base64.encodeToString(secret, Base64.NO_WRAP)).putString("iv", Base64.encodeToString(open.iv, Base64.NO_WRAP)).apply()
                onDone(null)
            }
        }.onFailure { onDone("Pemindai di HP ini tidak bisa dipakai.") }
    }

    /** Memberikan email dan kata sandi setelah pemindai mengenali pemiliknya. */
    fun unlockWithBiometric(activity: FragmentActivity, onError: (String?) -> Unit, onUnlocked: (email: String, password: String) -> Unit) {
        val p = prefs(activity)
        try {
            val key = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.getKey(KEY_ALIAS, null) as SecretKey
            val iv = Base64.decode(p.getString("iv", ""), Base64.NO_WRAP)
            val c = cipher().apply { init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv)) }
            prompt(activity, "Masuk ke TERA Benteng", c, onError) { open ->
                onUnlocked(p.getString("email", "").orEmpty(), String(open.doFinal(Base64.decode(p.getString("secret", ""), Base64.NO_WRAP))))
            }
        } catch (_: KeyPermanentlyInvalidatedException) {
            forgetBiometric(activity)
            onError("Sidik jari di HP ini berubah. Masuk dengan kata sandi, lalu aktifkan lagi di Profil.")
        } catch (e: Exception) {
            Log.w("PasswordLogin", "biometrik", e)
            onError("Pemindai tidak bisa dipakai. Masuk dengan kata sandi.")
        }
    }
}
