package com.example.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.ui.theme.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.sipantauDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "sipantau_preferences"
)

class ThemePreferences(private val context: Context) {

    private val themeModeKey = stringPreferencesKey("theme_mode")

    /**
     * Defaults strictly to [ThemeMode.LIGHT]. Never follows system dark mode automatically.
     */
    val themeModeFlow: Flow<ThemeMode> = context.sipantauDataStore.data.map { prefs ->
        when (prefs[themeModeKey]) {
            ThemeMode.DARK.name -> ThemeMode.DARK
            else -> ThemeMode.LIGHT
        }
    }

    suspend fun setThemeMode(mode: ThemeMode) {
        context.sipantauDataStore.edit { prefs ->
            prefs[themeModeKey] = mode.name
        }
    }
}
