package com.example.data

import android.content.Context
import android.util.Log
import androidx.datastore.core.DataStore
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.ui.theme.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

private val Context.sipantauDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "sipantau_preferences",
    corruptionHandler = ReplaceFileCorruptionHandler { err ->
        Log.w("ThemePreferences", "DataStore corrupted, resetting preferences", err)
        emptyPreferences()
    }
)

class ThemePreferences(private val context: Context) {

    private val themeModeKey = stringPreferencesKey("theme_mode")

    /**
     * Defaults strictly to [ThemeMode.LIGHT]. Never follows system dark mode automatically.
     */
    val themeModeFlow: Flow<ThemeMode> = context.sipantauDataStore.data
        .catch { err ->
            if (err is IOException) {
                Log.w("ThemePreferences", "Failed reading DataStore preferences", err)
                emit(emptyPreferences())
            } else {
                throw err
            }
        }
        .map { prefs ->
            when (prefs[themeModeKey]) {
                ThemeMode.DARK.name -> ThemeMode.DARK
                else -> ThemeMode.LIGHT
            }
        }

    suspend fun setThemeMode(mode: ThemeMode) {
        runCatching {
            context.sipantauDataStore.edit { prefs ->
                prefs[themeModeKey] = mode.name
            }
        }.onFailure { err ->
            Log.w("ThemePreferences", "Failed saving theme mode", err)
        }
    }
}
