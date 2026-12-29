package dev.nocfer.pwo

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.data.MediaFiles
import dev.nocfer.pwo.data.Store
import dev.nocfer.pwo.domain.Catalogue
import dev.nocfer.pwo.workout.RestAlerts
import dev.nocfer.pwo.workout.WorkoutOwner
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class App : Application() {
    /** Outlives every screen, so a write started by one that closes still lands. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val media by lazy { MediaFiles(this) }
    val store by lazy { Store(this, media) }
    val prefs by lazy { getSharedPreferences("pwo", Context.MODE_PRIVATE) }
    val alerts by lazy { RestAlerts(this) }
    val workout by lazy { WorkoutOwner(store, alerts, scope) }

    /** Read once, when a screen first asks for it, so starting the app never waits for it. */
    val catalogue by lazy {
        scope.async(Dispatchers.Default) { Catalogue.read(assets.open("catalogue/english.json").bufferedReader().use { it.readText() }) }
    }

    /** Null only until the first read. */
    val data: StateFlow<Data?> by lazy {
        combine(store.exercises, store.programs, store.logs, ::Data).flowOn(Dispatchers.Default)
            .stateIn(scope, SharingStarted.WhileSubscribed(5_000), null)
    }

    private var savedName by mutableStateOf("")
    var displayName: String
        get() = savedName.ifBlank { "Athlete" }
        set(value) { savedName = value.trim(); prefs.edit().putString("displayName", savedName).apply() }

    override fun onCreate() {
        super.onCreate()
        savedName = prefs.getString("displayName", "") ?: ""
        workout.load()
        scope.launch { media.sweep(store.exercises.first().mapNotNull { it.media }) }
    }
}

val Context.app get() = applicationContext as App
