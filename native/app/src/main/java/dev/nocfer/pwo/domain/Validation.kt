package dev.nocfer.pwo.domain

import dev.nocfer.pwo.R

/** The Ionicons names Exercises have always stored; kept so Backups work both ways. */
val EXERCISE_ICONS = listOf(
    "barbell", "fitness", "walk", "bicycle", "body", "heart", "timer", "flash", "trending-up",
    "medal", "trophy", "star", "checkmark-circle", "play-circle", "pause-circle", "stop-circle"
)

private fun nameProblem(name: String): Message? = when {
    name.isBlank() -> R.string.library_name_missing
    name.length > 100 -> R.string.library_name_too_long
    name.any { it.isISOControl() } -> R.string.library_name_bad_characters
    else -> null
}?.let { Message(it) }

/** Why an Exercise can't be stored, or null. */
fun exerciseProblem(name: String, icon: String?): Message? =
    nameProblem(name) ?: Message(R.string.library_icon_unknown).takeIf { icon != null && icon !in EXERCISE_ICONS }

/** Why a Program can't be stored, or null. The one check for the editor, a QR code and a Backup. */
fun programProblem(p: Program): Message? = nameProblem(p.name)
    ?: Message(R.string.library_description_too_long).takeIf { (p.description?.length ?: 0) > 1000 }
    ?: Message(R.string.library_warmup_too_short).takeIf { p.initialWarmup != null && p.initialWarmup.seconds <= 0 }
    ?: Message(R.string.library_rest_negative).takeIf { (p.defaultRestBetweenExercises ?: 0) < 0 }
    ?: Message(R.string.library_program_empty).takeIf { p.blocks.isEmpty() }
    ?: p.blocks.firstNotNullOfOrNull(::blockProblem)

private fun blockProblem(b: Block): Message? = when {
    b.type != "exercise" || b.exerciseId.isBlank() -> R.string.library_block_without_exercise
    b.targetReps != null && (b.targetReps.values.isEmpty() || b.targetReps.values.any { it <= 0 }) -> R.string.library_reps_too_few
    b.durationSeconds != null && b.durationSeconds <= 0 -> R.string.library_hold_too_short
    b.setCount < 1 -> R.string.library_sets_too_few
    b.restBetweenSets != null && (b.restBetweenSets.values.isEmpty() && b.setCount > 1 || b.restBetweenSets.values.any { it < 0 }) -> R.string.library_rest_negative
    else -> null
}?.let { Message(it) }
