package dev.nocfer.pwo.ui

import android.content.res.Resources
import android.text.format.DateFormat
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.*
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Words shared by several screens. In a composable, pass `LocalResources.current`. */

/** "3 exercises": [plural] is one of R.plurals. */
fun Resources.count(plural: Int, n: Int): String = getQuantityString(plural, n, n)

/** The parts of a date in the order the language puts them: "MMMd" is "Dec 29" or "29 dic". */
fun dateFormat(skeleton: String): DateTimeFormatter =
    Locale.getDefault().let { DateTimeFormatter.ofPattern(DateFormat.getBestDateTimePattern(it, skeleton), it) }

val Category.label get() = when (this) {
    Category.Strength -> R.string.category_strength
    Category.Cardio -> R.string.category_cardio
    Category.Flexibility -> R.string.category_flexibility
    Category.Skill -> R.string.category_skill
}

fun Resources.minutes(seconds: Long): String {
    val m = (seconds / 60).toInt()
    return if (m < 60) getString(R.string.minutes_short, m)
    else if (m % 60 == 0) getString(R.string.hours_short, m / 60)
    else getString(R.string.hours_minutes_short, m / 60, m % 60)
}

fun Resources.summary(block: Block): String {
    val work = block.durationSeconds?.let { getString(R.string.hold_length, formatClock(it * 1000L)) }
        ?: block.targetReps?.let { getString(R.string.reps_count, if (it.varies) it.values.joinToString("/") else "${it[0]}") }
        ?: getString(R.string.self_guided)
    return if (block.setCount > 1) "${block.setCount} × $work" else work.replaceFirstChar { it.uppercase() }
}

/** "100 kg × 5", or "5 reps" at bodyweight. */
fun Resources.effort(weight: Double, reps: Int): String =
    if (weight > 0) "${formatKg(weight)}\u00A0kg\u00A0×\u00A0$reps" else getString(R.string.workout_reps_short, reps)

/** The best of what was done: "top 100 kg", "top 12 reps" at bodyweight, or "top 1:10". */
fun Resources.top(exercise: WorkoutExercise): String = getString(R.string.workout_top, when {
    exercise.isTimed -> formatClock(exercise.topHold * 1000L)
    exercise.topWeight > 0 -> "${formatKg(exercise.topWeight)} kg"
    else -> getString(R.string.workout_reps_short, exercise.topReps)
})

/** "5 exercises · about 34 min" */
fun Resources.size(program: Program): String =
    getString(R.string.exercises_and_minutes, count(R.plurals.exercises, program.blocks.size), program.estimatedMinutes())
