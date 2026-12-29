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
import android.content.res.Resources
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import dev.nocfer.pwo.MainActivity
import dev.nocfer.pwo.R
import dev.nocfer.pwo.app
import dev.nocfer.pwo.domain.Action
import dev.nocfer.pwo.domain.RestTimer
import dev.nocfer.pwo.domain.WorkoutSet
import dev.nocfer.pwo.domain.WorkoutState
import dev.nocfer.pwo.domain.formatClock
import dev.nocfer.pwo.domain.formatCountdown
import dev.nocfer.pwo.domain.formatKg
import kotlinx.coroutines.launch

/**
 * The rest alert. A system alarm fires it, so it arrives with the phone locked, idle, or the
 * app killed. `setAlarmClock` is the only kind Android never delays or rate-limits; the others
 * may be held back when several Rests follow each other on an idle phone.
 *
 * Two notifications. A silent ongoing one follows the whole Workout: lime with the Set to log,
 * cyan with the countdown during a Rest; Android 16 shows it as a Live Update. A loud one says
 * a Rest is over.
 */
class RestAlerts(private val context: Context) {
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val notifications = NotificationManagerCompat.from(context)
    private var armedFor: Long? = null
    private var shown: List<Any?>? = null

    init {
        // A channel's importance is fixed once made. The first one was too low for the lock screen.
        context.getSystemService(NotificationManager::class.java).deleteNotificationChannel("workout")
        createChannels()
    }

    /** Again after a language change: Android then only updates the names and descriptions. */
    fun createChannels() {
        val sound = Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/rest_over")
        context.getSystemService(NotificationManager::class.java).createNotificationChannels(listOf(
            NotificationChannel(ONGOING, context.getString(R.string.workout_channel_ongoing), NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = context.getString(R.string.workout_channel_ongoing_about)
                setSound(null, null)
                enableVibration(false)
                setShowBadge(false)
            },
            NotificationChannel(REST_OVER, context.getString(R.string.workout_channel_rest_over), NotificationManager.IMPORTANCE_HIGH).apply {
                description = context.getString(R.string.workout_channel_rest_over_about)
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
            if (endsAt != null) alarms.setAlarmClock(AlarmManager.AlarmClockInfo(endsAt, openApp()), restOver())
            else alarms.cancel(restOver())
            armedFor = endsAt
        }
        if (state == null) {
            shown = null
            notifications.cancel(ONGOING_ID)
            notifications.cancel(REST_OVER_ID)
            return
        }
        val showing = listOf(state.id, state.rest, state.current, state.set, state.openSets, state.totalSets, state.nextExercise)
        if (showing != shown) {
            shown = showing
            // Whatever changed, "Rest over" is old news.
            notifications.cancel(REST_OVER_ID)
            post(ONGOING_ID, ongoing(state))
            if (endsAt != null && endsAt > System.currentTimeMillis() && canNotify(context)) RestBarService.start(context)
        }
    }

    /** Moves the rest bar along, unless the user swiped the notification away. */
    fun redraw(state: WorkoutState) {
        if (notifications.activeNotifications.any { it.id == ONGOING_ID }) post(ONGOING_ID, ongoing(state))
    }

    /** Puts the ongoing notification back, after permission arrives. */
    fun refresh(state: WorkoutState?) { shown = null; sync(state) }

    fun announceRestOver(state: WorkoutState, wasWarmup: Boolean) = post(
        REST_OVER_ID,
        NotificationCompat.Builder(context, REST_OVER)
            .setSmallIcon(R.drawable.ic_barbell)
            .setColor(LIME)
            .setContentTitle(context.getString(if (wasWarmup) R.string.workout_warmup_over else R.string.workout_rest_over))
            .setContentText(state.nextUp(context.resources))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openApp())
            .setAutoCancel(true)
            .build()
    )

    fun ongoing(state: WorkoutState) = NotificationCompat.Builder(context, ONGOING).apply {
        setSmallIcon(R.drawable.ic_barbell)
        setOngoing(true)
        setOnlyAlertOnce(true)
        setCategory(NotificationCompat.CATEGORY_WORKOUT)
        setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        setContentIntent(openApp())
        // Android 16 shows this as a Live Update: a status-bar chip and a lock-screen card.
        setRequestPromotedOngoing(true)
        state.rest?.let { resting(it, state) } ?: working(state)
    }.build()

    private fun NotificationCompat.Builder.resting(rest: RestTimer, state: WorkoutState) {
        val left = rest.leftMs(System.currentTimeMillis())
        setColor(CYAN)
        setContentText(context.getString(R.string.workout_next, state.nextUp(context.resources)))
        if (rest.isPaused) {
            setContentTitle(context.getString(if (rest.isWarmup) R.string.workout_warmup_paused_at else R.string.workout_rest_paused_at, formatCountdown(left)))
            setShortCriticalText(formatCountdown(left))
            setShowWhen(false)
            addAction(0, context.getString(R.string.workout_resume), button(RESUME))
        } else {
            setContentTitle(context.getString(if (rest.isWarmup) R.string.workout_warmup else R.string.workout_rest))
            // The system's own clock counts down. It rounds down and the app rounds up.
            setUsesChronometer(true)
            setChronometerCountDown(true)
            setShowWhen(true)
            setWhen(System.currentTimeMillis() + left + 999)
            addAction(0, context.getString(R.string.workout_pause), button(PAUSE))
        }
        addAction(0, "+15s", button(EXTEND))
        addAction(0, context.getString(R.string.workout_skip), button(SKIP))
        // An extended Rest can have more left than it started with.
        val total = (maxOf(rest.durationMs, left) / 1000).toInt()
        bar(listOf(total), total - (left / 1000).toInt(), CYAN)
    }

    private fun NotificationCompat.Builder.working(state: WorkoutState) {
        val set = state.set
        val at = state.current
        setColor(LIME)
        setUsesChronometer(true)
        setShowWhen(true)
        setWhen(state.startedAt)
        if (at != null && set != null) {
            setContentTitle(state.exercise?.name)
            setContentText(context.getString(R.string.workout_set_of, at.set + 1, state.exercise?.sets?.size, set.target(context.resources)))
            setSubText(state.programName)
            val shown = ShownSet(state.id, at)
            // The last Set ends the Workout, and only an activity can show its recap.
            if (state.openSets == 1) addAction(0, context.getString(R.string.workout_log_and_finish), openApp(LOG_AND_FINISH, shown.toUri()))
            else addAction(0, context.getString(R.string.workout_log_set), button(LOG, shown.toUri()))
        } else {
            setContentTitle(state.programName)
            setContentText(context.getString(if (state.openSets > 0) R.string.workout_pick_next else R.string.workout_all_sets_done))
        }
        if (state.nextExercise != null) addAction(0, context.getString(R.string.workout_next_exercise), button(NEXT))
        val resolved = state.totalSets - state.openSets
        // The chip has room for about seven characters.
        setShortCriticalText("$resolved/${state.totalSets}")
        bar(state.exercises.map { it.sets.size }, resolved, LIME)
    }

    /** One segment per length; what lies ahead is dimmed. */
    private fun NotificationCompat.Builder.bar(segments: List<Int>, done: Int, color: Int) {
        if (Build.VERSION.SDK_INT >= 36) setStyle(
            NotificationCompat.ProgressStyle().setStyledByProgress(true).setProgress(done)
                .setProgressSegments(segments.filter { it > 0 }.map { NotificationCompat.ProgressStyle.Segment(it).setColor(color) })
        ) else setProgress(segments.sum(), done, false)
    }

    @SuppressLint("MissingPermission")
    private fun post(id: Int, notification: android.app.Notification) {
        if (canNotify(context)) notifications.notify(id, notification)
    }

    private fun openApp(action: String = OPEN_WORKOUT, data: Uri? = null) = PendingIntent.getActivity(
        context, 0,
        Intent(context, MainActivity::class.java).setAction(action).setData(data).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun restOver() = button(OVER)

    private fun button(action: String, data: Uri? = null) = PendingIntent.getBroadcast(
        context, 0, Intent(context, RestReceiver::class.java).setAction(action).setData(data),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    companion object {
        const val ONGOING = "workout_live"
        const val REST_OVER = "rest_over"
        const val OPEN_WORKOUT = "dev.nocfer.pwo.OPEN_WORKOUT"
        const val LOG_AND_FINISH = "dev.nocfer.pwo.LOG_AND_FINISH"
        const val LOG = "dev.nocfer.pwo.LOG_SET"
        const val NEXT = "dev.nocfer.pwo.NEXT_EXERCISE"
        const val PAUSE = "dev.nocfer.pwo.PAUSE_REST"
        const val RESUME = "dev.nocfer.pwo.RESUME_REST"
        const val EXTEND = "dev.nocfer.pwo.EXTEND_REST"
        const val SKIP = "dev.nocfer.pwo.SKIP_REST"
        const val OVER = "dev.nocfer.pwo.REST_OVER"
        const val ONGOING_ID = 1
        private const val REST_OVER_ID = 2
        private const val LIME = 0xFFC6F24E.toInt()
        private const val CYAN = 0xFF56E0F0.toInt()

        fun canNotify(context: Context) =
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED &&
                NotificationManagerCompat.from(context).areNotificationsEnabled()

        /** Whether a Rest ending will actually be heard: the user can also mute just that channel. */
        fun canAlert(context: Context) = canNotify(context) &&
            (NotificationManagerCompat.from(context).getNotificationChannel(REST_OVER)?.importance ?: NotificationManager.IMPORTANCE_HIGH) >= NotificationManager.IMPORTANCE_DEFAULT
    }
}

/** "Set 2 · Squat · 100 kg × 5" */
fun WorkoutState.nextUp(resources: Resources): String {
    val set = set ?: return programName
    return resources.getString(R.string.workout_next_up, setIndex + 1, exercise?.name, set.target(resources))
}

private fun WorkoutSet.target(resources: Resources) =
    durationSeconds?.let { resources.getString(R.string.workout_hold_target, formatClock(it * 1000L)) } ?: "${formatKg(weight)}\u00A0kg\u00A0×\u00A0$reps"

/** The alarm and the notification buttons. Runs in a fresh process if the app was killed. */
class RestReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.app
        val pending = goAsync()
        app.scope.launch {
            try {
                app.workout.load().join()
                when (intent.action) {
                    RestAlerts.LOG -> ShownSet.from(intent.data)?.let { app.workout.logSet(it).join() }
                    // The button is only drawn between Sets; a late tap must not move on during a Rest.
                    RestAlerts.NEXT -> app.workout.state.value?.takeIf { it.rest == null }?.nextExercise
                        ?.let { app.workout.dispatch(Action.Expand(it)).join() }
                    RestAlerts.PAUSE -> app.workout.dispatch(Action.PauseRest(System.currentTimeMillis())).join()
                    RestAlerts.RESUME -> app.workout.dispatch(Action.ResumeRest(System.currentTimeMillis())).join()
                    RestAlerts.EXTEND -> app.workout.dispatch(Action.ExtendRest(System.currentTimeMillis())).join()
                    RestAlerts.SKIP -> app.workout.dispatch(Action.EndRest).join()
                    RestAlerts.OVER -> {
                        val rest = app.workout.state.value?.rest
                        // Already extended, paused or skipped: this alarm is out of date.
                        if (rest?.endsAt != null && rest.endsAt!! <= System.currentTimeMillis() + 500) {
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
