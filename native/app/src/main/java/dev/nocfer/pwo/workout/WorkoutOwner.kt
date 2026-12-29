package dev.nocfer.pwo.workout

import dev.nocfer.pwo.data.Store
import dev.nocfer.pwo.domain.Action
import dev.nocfer.pwo.domain.WorkoutState
import dev.nocfer.pwo.domain.reduce
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * The single owner of the in-flight Workout. Screens and notification buttons all change it
 * through [dispatch], and each change updates the saved copy, the alarm and the notification,
 * so none of them can disagree. Main thread only.
 */
class WorkoutOwner(private val store: Store, private val alerts: RestAlerts, private val scope: CoroutineScope) {
    private val _state = MutableStateFlow<WorkoutState?>(null)
    val state: StateFlow<WorkoutState?> = _state.asStateFlow()

    /** The Workout that just finished, until its recap is closed. */
    private val _finished = MutableStateFlow<WorkoutState?>(null)
    val finished: StateFlow<WorkoutState?> = _finished.asStateFlow()

    private val writes = Mutex()
    private var loading: Job? = null

    fun load(): Job = loading ?: scope.launch {
        val saved = store.activeWorkout() ?: return@launch
        // A finished one still here means its Log never landed: write it now.
        if (saved.isCompleted) store.finish(saved) else set(saved)
    }.also { loading = it }

    fun start(workout: WorkoutState): Job = set(workout)

    /** The returned Job ends once the change is saved. */
    fun dispatch(action: Action): Job {
        val current = _state.value ?: return Job().apply { complete() }
        val next = reduce(current, action)
        return if (next === current) Job().apply { complete() } else set(next)
    }

    fun closeRecap() { _finished.value = null }

    private fun set(next: WorkoutState): Job {
        if (next.isCompleted) {
            _finished.value = next.takeIf { it.doneSets > 0 }
            _state.value = null
        } else _state.value = next
        alerts.sync(_state.value)
        return scope.launch {
            writes.withLock {
                if (next.isCompleted) {
                    store.saveActive(next)
                    store.finish(next)
                } else _state.value?.takeIf { it.id == next.id }?.let { store.saveActive(it) }
            }
        }
    }
}
