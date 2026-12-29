package dev.nocfer.pwo

import android.app.Application
import android.content.Context
import android.content.res.Configuration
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
import kotlinx.coroutines.Deferred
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

    private var readCatalogue: Pair<String, Deferred<Catalogue>>? = null
    /**
     * In the app's language. Read when a screen first asks for it, so starting the app never waits
     * for it, and again only after the language changed. Ask on the main thread.
     */
    val catalogue: Deferred<Catalogue> get() {
        val file = getString(R.string.catalogue_file)
        return readCatalogue?.takeIf { it.first == file }?.second
            ?: scope.async(Dispatchers.Default) { Catalogue.read(assets.open(file).bufferedReader().use { it.readText() }) }.also { readCatalogue = file to it }
    }

    /** Null only until the first read. */
    val data: StateFlow<Data?> by lazy {
        combine(store.exercises, store.programs, store.logs, ::Data).flowOn(Dispatchers.Default)
            .stateIn(scope, SharingStarted.WhileSubscribed(5_000), null)
    }

    private var savedName by mutableStateOf("")
    var displayName: String
        get() = savedName.ifBlank { getString(R.string.default_name) }
        set(value) { savedName = value.trim(); prefs.edit().putString("displayName", savedName).apply() }

    override fun onCreate() {
        super.onCreate()
        savedName = prefs.getString("displayName", "") ?: ""
        workout.load()
        scope.launch { media.sweep(store.exercises.first().mapNotNull { it.media }) }
    }

    /** The language may have changed, and notifications don't follow by themselves. */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        alerts.createChannels()
        workout.state.value?.let(alerts::redraw)
    }
}

val Context.app get() = applicationContext as App
