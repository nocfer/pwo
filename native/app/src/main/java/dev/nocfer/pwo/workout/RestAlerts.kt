package dev.nocfer.pwo.workout

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import dev.nocfer.pwo.MainActivity
import dev.nocfer.pwo.R
import dev.nocfer.pwo.app
import dev.nocfer.pwo.domain.Action
import dev.nocfer.pwo.domain.WorkoutState
import dev.nocfer.pwo.domain.formatClock
import dev.nocfer.pwo.domain.formatKg
import kotlinx.coroutines.launch

/**
 * The rest alert. A system alarm fires it, so it arrives with the phone locked, idle, or the
 * app killed. `setAlarmClock` is the only kind Android never delays or rate-limits; the others
 * may be held back when several Rests follow each other on an idle phone.
 *
 * Two notifications: a silent ongoing one with the countdown, +15s and Skip, and a loud one
 * when Rest ends.
 */
class RestAlerts(private val context: Context) {
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val notifications = NotificationManagerCompat.from(context)
    private var armedFor: Long? = null
    private var shown: List<Any?>? = null

    init {
        val sound = Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/rest_over")
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannels(listOf(
            NotificationChannel(ONGOING, "Workout in progress", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
            NotificationChannel(REST_OVER, "Rest over", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Sound and vibration when a rest ends"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 350, 150, 350, 150, 600)
                setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            }
        ))
    }

    /** Brings the alarm and the ongoing notification in line with [state]. */
    fun sync(state: WorkoutState?) {
        val endsAt = state?.rest?.endsAt
        if (endsAt != armedFor || endsAt == null) {
            if (endsAt != null) {
                alarms.setAlarmClock(AlarmManager.AlarmClockInfo(endsAt, openApp()), restOver())
                notifications.cancel(REST_OVER_ID)
            } else alarms.cancel(restOver())
            armedFor = endsAt
        }
        if (state == null) {
            shown = null
            notifications.cancel(ONGOING_ID)
            notifications.cancel(REST_OVER_ID)
            return
        }
        val showing = listOf(state.id, endsAt, state.exerciseIndex, state.setIndex, state.doneSets, state.totalSets)
        if (showing != shown) {
            shown = showing
            post(ONGOING_ID, ongoing(state))
        }
    }

    /** Puts the ongoing notification back, after permission arrives. */
    fun refresh(state: WorkoutState?) { shown = null; sync(state) }

    fun announceRestOver(state: WorkoutState, wasWarmup: Boolean) = post(
        REST_OVER_ID,
        NotificationCompat.Builder(context, REST_OVER)
            .setSmallIcon(R.drawable.ic_barbell)
            .setColor(LIME)
            .setContentTitle(if (wasWarmup) "Warm-up over" else "Rest over")
            .setContentText(state.nextUp())
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openApp())
            .setAutoCancel(true)
            .build()
    )

    private fun ongoing(state: WorkoutState) = NotificationCompat.Builder(context, ONGOING).apply {
        val rest = state.rest
        setSmallIcon(R.drawable.ic_barbell)
        setColor(LIME)
        setOngoing(true)
        setOnlyAlertOnce(true)
        setCategory(NotificationCompat.CATEGORY_WORKOUT)
        setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        setContentIntent(openApp())
        setUsesChronometer(true)
        setShowWhen(true)
        setContentText(state.nextUp())
        // Android 16 shows this as a Live Update: a status-bar chip and a lock-screen card.
        setRequestPromotedOngoing(true)
        setStyle(NotificationCompat.ProgressStyle().setProgress(state.doneSets)
            .addProgressSegment(NotificationCompat.ProgressStyle.Segment(maxOf(1, state.totalSets)).setColor(LIME)))
        if (rest != null) {
            setContentTitle(if (rest.isWarmup) "Warm-up" else "Resting")
            setWhen(rest.endsAt)
            setChronometerCountDown(true)
            addAction(0, "+15s", button(EXTEND))
            addAction(0, "Skip", button(SKIP))
        } else {
            setContentTitle(state.programName)
            setWhen(state.startedAt)
        }
    }.build()

    @SuppressLint("MissingPermission")
    private fun post(id: Int, notification: android.app.Notification) {
        if (canNotify(context)) notifications.notify(id, notification)
    }

    private fun openApp() = PendingIntent.getActivity(
        context, 0,
        Intent(context, MainActivity::class.java).setAction(OPEN_WORKOUT).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun restOver() = button(OVER)

    private fun button(action: String) = PendingIntent.getBroadcast(
        context, 0, Intent(context, RestReceiver::class.java).setAction(action),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    companion object {
        const val ONGOING = "workout"
        const val REST_OVER = "rest_over"
        const val OPEN_WORKOUT = "dev.nocfer.pwo.OPEN_WORKOUT"
        const val EXTEND = "dev.nocfer.pwo.EXTEND_REST"
        const val SKIP = "dev.nocfer.pwo.SKIP_REST"
        const val OVER = "dev.nocfer.pwo.REST_OVER"
        private const val ONGOING_ID = 1
        private const val REST_OVER_ID = 2
        private const val LIME = 0xFFC6F24E.toInt()

        fun canNotify(context: Context) =
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED &&
                NotificationManagerCompat.from(context).areNotificationsEnabled()

        /** Whether a Rest ending will actually be heard: the user can also mute just that channel. */
        fun canAlert(context: Context) = canNotify(context) &&
            (NotificationManagerCompat.from(context).getNotificationChannel(REST_OVER)?.importance ?: NotificationManager.IMPORTANCE_HIGH) >= NotificationManager.IMPORTANCE_DEFAULT
    }
}

/** "Set 2 · Squat · 100 kg × 5" */
fun WorkoutState.nextUp(): String {
    val set = set ?: return programName
    val target = set.durationSeconds?.let { "Hold ${formatClock(it * 1000L)}" } ?: "${formatKg(set.weight)}\u00A0kg\u00A0×\u00A0${set.reps}"
    return "Set ${setIndex + 1} · ${exercise?.name} · $target"
}

/** The alarm and both notification buttons. Runs in a fresh process if the app was killed. */
class RestReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.app
        val pending = goAsync()
        app.scope.launch {
            try {
                app.workout.load().join()
                when (intent.action) {
                    RestAlerts.EXTEND -> app.workout.dispatch(Action.ExtendRest(System.currentTimeMillis())).join()
                    RestAlerts.SKIP -> app.workout.dispatch(Action.EndRest).join()
                    RestAlerts.OVER -> {
                        val rest = app.workout.state.value?.rest
                        // Already extended or skipped: this alarm is out of date.
                        if (rest != null && rest.endsAt <= System.currentTimeMillis() + 500) {
                            val saved = app.workout.dispatch(Action.EndRest)
                            app.workout.state.value?.let { app.alerts.announceRestOver(it, rest.isWarmup) }
                            saved.join()
                        }
                    }
                }
            } finally {
                pending.finish()
            }
        }
    }
}
