package dev.nocfer.pwo.workout

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.PowerManager
import dev.nocfer.pwo.app
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/**
 * Keeps the rest bar moving. Android freezes an app in the background, so without this the bar
 * would stand still while the system's own countdown ran on. It only redraws: the alarm ends the
 * Rest and sounds the alert, whether or not this is running.
 *
 * It stops itself when no Rest is running. Never stop it from outside: that crashes the app if
 * it lands before [onStartCommand].
 */
class RestBarService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var following: Job? = null

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        following?.cancel()
        following = scope.launch {
            val app = this@RestBarService.app
            // Restarted by the system after a crash, the Workout still has to be read.
            app.workout.load().join()
            val first = app.workout.state.value
            if (first == null) { stopSelf(startId); return@launch }
            startForeground(
                RestAlerts.ONGOING_ID, app.alerts.ongoing(first),
                if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
            )
            val power = getSystemService(PowerManager::class.java)
            app.workout.state.collectLatest { state ->
                val rest = state?.rest
                if (rest?.endsAt == null) {
                    // Between Sets the notification stays, without the service.
                    stopForeground(if (state == null) STOP_FOREGROUND_REMOVE else STOP_FOREGROUND_DETACH)
                    stopSelf(startId)
                } else while (rest.leftMs(System.currentTimeMillis()) > 0) {
                    delay(maxOf(1000, rest.durationMs / 100))
                    if (power.isInteractive) app.alerts.redraw(state)
                }
            }
        }
        return START_STICKY
    }

    override fun onDestroy() = scope.cancel()

    companion object {
        fun start(context: Context) {
            // Refused from the background now and then. The bar stands still; the rest still works.
            try { context.startForegroundService(Intent(context, RestBarService::class.java)) } catch (_: IllegalStateException) {}
        }
    }
}
