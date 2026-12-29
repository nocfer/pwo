package dev.nocfer.pwo.domain

/** The Ionicons names Exercises have always stored; kept so Backups work both ways. */
val EXERCISE_ICONS = listOf(
    "barbell", "fitness", "walk", "bicycle", "body", "heart", "timer", "flash", "trending-up",
    "medal", "trophy", "star", "checkmark-circle", "play-circle", "pause-circle", "stop-circle"
)

private fun nameProblem(name: String) = when {
    name.isBlank() -> "Name is required"
    name.length > 100 -> "Name must be no more than 100 characters"
    name.any { it.isISOControl() } -> "Name has characters that aren't allowed"
    else -> null
}

/** Why an Exercise can't be stored, or null. */
fun exerciseProblem(name: String, icon: String?): String? =
    nameProblem(name) ?: "Icon must be one of the predefined icons".takeIf { icon != null && icon !in EXERCISE_ICONS }

/** Why a Program can't be stored, or null. The one check for the editor, a QR code and a Backup. */
fun programProblem(p: Program): String? = nameProblem(p.name)
    ?: "Description must be no more than 1000 characters".takeIf { (p.description?.length ?: 0) > 1000 }
    ?: "Warm-up must be longer than 0".takeIf { p.initialWarmup != null && p.initialWarmup.seconds <= 0 }
    ?: "Rest can't be negative".takeIf { (p.defaultRestBetweenExercises ?: 0) < 0 }
    ?: "Add at least one exercise".takeIf { p.blocks.isEmpty() }
    ?: p.blocks.firstNotNullOfOrNull(::blockProblem)

private fun blockProblem(b: Block): String? = when {
    b.type != "exercise" || b.exerciseId.isBlank() -> "A block has no exercise"
    b.targetReps != null && (b.targetReps.values.isEmpty() || b.targetReps.values.any { it <= 0 }) -> "Reps must be at least 1"
    b.durationSeconds != null && b.durationSeconds <= 0 -> "A hold must be longer than 0"
    b.setCount < 1 -> "Sets must be at least 1"
    b.restBetweenSets != null && (b.restBetweenSets.values.isEmpty() && b.setCount > 1 || b.restBetweenSets.values.any { it < 0 }) -> "Rest can't be negative"
    else -> null
}
