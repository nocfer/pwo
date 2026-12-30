package dev.nocfer.pwo.domain

import kotlinx.serialization.Serializable

/**
 * The in-flight Workout as a pure state machine: every change is
 * `reduce(state, action)`, whether it came from the screen or a notification button.
 */

enum class SetStatus { Pending, Active, Completed, Skipped, Editing }

@Serializable
data class WorkoutSet(
    val reps: Int,
    val weight: Double,
    val status: SetStatus = SetStatus.Pending,
    val confirmedReps: Int? = null,
    val confirmedWeight: Double? = null,
    /** Target hold in seconds. Its presence is what makes a Set timed. */
    val durationSeconds: Int? = null,
    /** Seconds actually held; the target is left alone so an added Set inherits it. */
    val confirmedDurationSeconds: Int? = null,
    val restMs: Long? = null,
    /** When the Set was first confirmed; kept through an edit. */
    val completedAt: Long? = null
) {
    val isTimed get() = durationSeconds != null
    val isOpen get() = status == SetStatus.Pending || status == SetStatus.Active
    val isLocked get() = status == SetStatus.Completed || status == SetStatus.Skipped
}

@Serializable
data class WorkoutExercise(
    val exerciseId: String,
    val name: String,
    val sets: List<WorkoutSet>,
    val restMs: Long? = null,
    val note: String? = null,
    /** Its Block's place in the Program, which moving it within the Workout doesn't change. */
    val block: Int? = null
) {
    val isTimed get() = sets.any { it.isTimed }
    val isUntouched get() = sets.all { it.status == SetStatus.Pending }
    val completed get() = sets.filter { it.status == SetStatus.Completed }
    val topWeight get() = completed.maxOfOrNull { it.confirmedWeight ?: it.weight } ?: 0.0
    val topReps get() = completed.maxOfOrNull { it.confirmedReps ?: it.reps } ?: 0
    val topHold get() = completed.maxOfOrNull { it.confirmedDurationSeconds ?: it.durationSeconds ?: 0 } ?: 0
}

@Serializable
data class RestTimer(
    val startedAt: Long,
    val durationMs: Long,
    val isWarmup: Boolean = false,
    /** What was left when it was paused; null while it runs. */
    val pausedLeftMs: Long? = null
) {
    val isPaused get() = pausedLeftMs != null
    /** Null while paused: nobody knows yet. */
    val endsAt get() = if (isPaused) null else startedAt + durationMs
    fun leftMs(now: Long) = pausedLeftMs ?: maxOf(0, startedAt + durationMs - now)
}

@Serializable
data class WorkoutState(
    val id: String,
    val programId: String,
    val programName: String,
    val exercises: List<WorkoutExercise>,
    val exerciseIndex: Int = 0,
    val setIndex: Int = 0,
    val rest: RestTimer? = null,
    /** The Program's own rest between Blocks; null falls back to the next Block's Rest. */
    val restBetweenExercisesMs: Long? = null,
    val startedAt: Long,
    val completedAt: Long? = null
) {
    val isCompleted get() = completedAt != null
    val exercise get() = exercises.getOrNull(exerciseIndex)
    val set get() = exercise?.sets?.getOrNull(setIndex)
    /**
     * The Set to do now, or null when none is left. While a finished Exercise is open or a logged
     * Set is being corrected, it is the one that comes after.
     */
    val current get() = SetRef(exerciseIndex, setIndex).let { if (set?.isOpen == true) it else nextPending(exercises, it) }
    /** The Exercise after the current one with something left to do, wrapping round. */
    val nextExercise get() = (current?.exercise ?: exerciseIndex).let { from -> (1 until exercises.size).map { (from + it) % exercises.size } }
        .firstOrNull { i -> exercises[i].sets.any { it.isOpen } }
    /** Nothing left to do or correct. It still goes on until the user finishes it. */
    val isAllDone get() = exercises.all { e -> e.sets.all { it.isLocked } }
    val totalSets get() = exercises.sumOf { it.sets.size }
    val doneSets get() = exercises.sumOf { it.completed.size }
    val openSets get() = exercises.sumOf { e -> e.sets.count { it.isOpen } }
    val reps get() = exercises.sumOf { e -> e.completed.filterNot { it.isTimed }.sumOf { it.confirmedReps ?: it.reps } }
    val volume get() = exercises.sumOf { e ->
        e.completed.filterNot { it.isTimed }.sumOf { (it.confirmedWeight ?: it.weight) * (it.confirmedReps ?: it.reps) }
    }

    /** The Exercise made from a Program's Block. A Workout saved by an older version only has its order to go by. */
    fun ofBlock(block: Int) = exercises.withIndex().find { (i, e) -> (e.block ?: i) == block }?.value
    fun setAt(at: SetRef) = exercises.getOrNull(at.exercise)?.sets?.getOrNull(at.set)
}

data class SetRef(val exercise: Int, val set: Int)

sealed interface Action {
    data class Expand(val exercise: Int, val set: Int? = null) : Action
    data class Change(val at: SetRef, val reps: Int, val weight: Double) : Action
    data class ChangeHold(val at: SetRef, val seconds: Int) : Action
    /** Confirms a Set, then starts the prescribed Rest if anything is left to do. */
    data class Confirm(val at: SetRef, val now: Long, val heldSeconds: Int? = null) : Action
    data class Skip(val at: SetRef) : Action
    data class Edit(val at: SetRef) : Action
    /** Puts a completed or skipped Set back to do. */
    data class Reopen(val at: SetRef) : Action
    data class AddSet(val exercise: Int) : Action
    data class Move(val from: Int, val to: Int) : Action
    data class ExtendRest(val now: Long) : Action
    data class PauseRest(val now: Long) : Action
    data class ResumeRest(val now: Long) : Action
    data object EndRest : Action
    data class Finish(val now: Long) : Action
}

const val REST_EXTEND_MS = 15_000L
private const val MAX_REST_MS = 15 * 60_000L
private const val DEFAULT_REST_MS = 60_000L

fun reduce(state: WorkoutState, action: Action): WorkoutState = when (action) {
    is Action.Expand -> expand(state, action)

    is Action.Change -> state.changeUnlocked(action.at) { it.copy(reps = action.reps, weight = action.weight) }
    is Action.ChangeHold -> state.changeUnlocked(action.at) { it.copy(durationSeconds = action.seconds) }

    is Action.Confirm -> confirm(state, action)

    is Action.Skip -> {
        val target = state.setAt(action.at)
        if (target == null || target.isLocked) state
        else resolveAndAdvance(state, action.at) { it.copy(status = SetStatus.Skipped) }
            .let { if (it.openSets == 0) it.copy(rest = null) else it }
    }

    is Action.Edit ->
        if (state.setAt(action.at)?.status != SetStatus.Completed) state
        else state.copy(
            exercises = state.exercises.revertEditing().mapSets { ref, set ->
                when {
                    ref == action.at -> set.copy(status = SetStatus.Editing)
                    set.status == SetStatus.Active -> set.copy(status = SetStatus.Pending)
                    else -> set
                }
            },
            exerciseIndex = action.at.exercise,
            setIndex = action.at.set
        )

    is Action.Reopen -> reopen(state, action.at)

    is Action.AddSet -> state.copy(exercises = state.exercises.mapIndexed { i, exercise ->
        if (i != action.exercise) return@mapIndexed exercise
        val last = exercise.sets.lastOrNull()
        exercise.copy(
            sets = exercise.sets + WorkoutSet(last?.reps ?: 0, last?.weight ?: 0.0,
                durationSeconds = last?.durationSeconds, restMs = last?.restMs)
        )
    }).let { next ->
        // With nothing under way, the new Set is the one to do.
        if (next.exercises.any { e -> e.sets.any { it.status == SetStatus.Active || it.status == SetStatus.Editing } }) next
        else next.exercises.activate(action.exercise, null).let { exercises ->
            next.copy(exercises = exercises, exerciseIndex = action.exercise, setIndex = exercises[action.exercise].sets.indexOfFirst { it.status == SetStatus.Active })
        }
    }

    is Action.Move -> {
        val from = state.exercises.getOrNull(action.from)
        val to = state.exercises.getOrNull(action.to)
        // Only untouched, upcoming Exercises move; never the one being performed.
        if (from == null || to == null || state.exerciseIndex in listOf(action.from, action.to) ||
            !from.isUntouched || !to.isUntouched
        ) state
        else state.copy(exercises = state.exercises.toMutableList().also {
            it[action.from] = to
            it[action.to] = from
        })
    }

    is Action.ExtendRest -> state.rest?.let { rest ->
        if (rest.pausedLeftMs != null)
            return@let state.copy(rest = rest.copy(pausedLeftMs = maxOf(rest.pausedLeftMs, minOf(rest.pausedLeftMs + REST_EXTEND_MS, MAX_REST_MS))))
        val latest = action.now + MAX_REST_MS - rest.durationMs
        state.copy(rest = rest.copy(startedAt = maxOf(rest.startedAt, minOf(rest.startedAt + REST_EXTEND_MS, latest))))
    } ?: state

    // At zero the alarm is already on its way, and only it ends a Rest.
    is Action.PauseRest -> state.rest?.takeIf { !it.isPaused && it.leftMs(action.now) > 0 }
        ?.let { state.copy(rest = it.copy(pausedLeftMs = it.leftMs(action.now))) } ?: state

    is Action.ResumeRest -> state.rest?.let { rest ->
        rest.pausedLeftMs?.let { state.copy(rest = rest.copy(startedAt = action.now + it - rest.durationMs, pausedLeftMs = null)) }
    } ?: state

    Action.EndRest -> state.copy(rest = null)
    is Action.Finish -> finish(state, action.now)
}

private fun expand(state: WorkoutState, action: Action.Expand): WorkoutState {
    val same = action.exercise == state.exerciseIndex
    if (action.exercise !in state.exercises.indices || (same && action.set == null)) return state
    val exercises = state.exercises.revertEditing().mapSets { _, set ->
        if (set.status == SetStatus.Active) set.copy(status = SetStatus.Pending) else set
    }.activate(action.exercise, action.set)
    val index = action.set ?: exercises[action.exercise].sets.indexOfFirst { it.status == SetStatus.Active }
    return state.copy(exercises = exercises, exerciseIndex = action.exercise, setIndex = maxOf(index, 0))
}

private fun confirm(state: WorkoutState, action: Action.Confirm): WorkoutState {
    val target = state.setAt(action.at)
    // A second tap must not advance twice.
    if (target == null || target.isLocked || state.isCompleted) return state
    val wasEdit = target.status == SetStatus.Editing
    val confirmed = resolveAndAdvance(state, action.at) {
        it.copy(
            status = SetStatus.Completed,
            confirmedReps = it.reps,
            confirmedWeight = it.weight,
            completedAt = if (wasEdit) it.completedAt ?: action.now else action.now,
            confirmedDurationSeconds = it.durationSeconds?.let { target -> action.heldSeconds ?: (if (wasEdit) it.confirmedDurationSeconds else null) ?: target }
        )
    }
    if (wasEdit) return confirmed
    if (confirmed.openSets == 0) return confirmed.copy(rest = null)
    val restMs = if (confirmed.exerciseIndex == action.at.exercise) {
        target.restMs ?: state.exercises[action.at.exercise].restMs
    } else {
        state.restBetweenExercisesMs ?: state.exercises[confirmed.exerciseIndex].restMs
    } ?: DEFAULT_REST_MS
    return confirmed.copy(rest = if (restMs > 0) RestTimer(action.now, restMs) else null)
}

private fun finish(state: WorkoutState, now: Long) = state.copy(
    exercises = state.exercises.revertEditing().mapSets { _, set ->
        if (set.isOpen) set.copy(status = SetStatus.Skipped) else set
    },
    rest = null,
    // With every Set done the training ended there, however long the user took to say so.
    completedAt = if (state.openSets > 0) now else state.exercises.flatMap { it.completed }.mapNotNull { it.completedAt }.maxOrNull() ?: now
)

private fun reopen(state: WorkoutState, at: SetRef): WorkoutState {
    if (state.setAt(at) == null) return state
    val exercises = state.exercises.mapSets { ref, set ->
        if (ref == at) set.copy(status = SetStatus.Pending) else set
    }
    val hasActive = exercises.any { e -> e.sets.any { it.status == SetStatus.Active } }
    return if (hasActive) state.copy(exercises = exercises, rest = null)
    else state.copy(
        exercises = exercises.activate(at.exercise, at.set),
        exerciseIndex = at.exercise,
        setIndex = at.set,
        rest = null
    )
}

/** The next Set to do: later in this Exercise, then the following Exercises, wrapping round. */
fun nextPending(exercises: List<WorkoutExercise>, from: SetRef): SetRef? {
    if (exercises.isEmpty()) return null
    fun first(exercise: Int, sets: IntRange) =
        sets.firstOrNull { exercises[exercise].sets[it].status == SetStatus.Pending }?.let { SetRef(exercise, it) }
    first(from.exercise, from.set + 1..exercises[from.exercise].sets.lastIndex)?.let { return it }
    for (offset in 1 until exercises.size) {
        val exercise = (from.exercise + offset) % exercises.size
        first(exercise, exercises[exercise].sets.indices)?.let { return it }
    }
    return first(from.exercise, 0..minOf(from.set, exercises[from.exercise].sets.lastIndex))
}

private fun resolveAndAdvance(state: WorkoutState, at: SetRef, mark: (WorkoutSet) -> WorkoutSet): WorkoutState {
    // Any other Set still being corrected goes back to what was logged.
    val exercises = state.exercises.mapSets { ref, set -> if (ref == at) mark(set) else set }.revertEditing()
    // Skipping a Set further down leaves the current one current.
    val current = exercises.indices.firstNotNullOfOrNull { e ->
        exercises[e].sets.indexOfFirst { it.status == SetStatus.Active }.takeIf { it >= 0 }?.let { SetRef(e, it) }
    }
    val next = current ?: nextPending(exercises, at) ?: return state.copy(exercises = exercises)
    return state.copy(
        exercises = if (current == null) exercises.activate(next.exercise, next.set) else exercises,
        exerciseIndex = next.exercise,
        setIndex = next.set
    )
}

fun List<WorkoutExercise>.revertEditing() = mapSets { _, set ->
    if (set.status != SetStatus.Editing) set
    else set.copy(status = SetStatus.Completed, reps = set.confirmedReps ?: set.reps, weight = set.confirmedWeight ?: set.weight)
}

private fun WorkoutState.changeUnlocked(at: SetRef, change: (WorkoutSet) -> WorkoutSet): WorkoutState {
    val target = setAt(at)
    if (target == null || target.isLocked) return this
    return copy(exercises = exercises.mapSets { ref, set -> if (ref == at) change(set) else set })
}

private fun List<WorkoutExercise>.mapSets(change: (SetRef, WorkoutSet) -> WorkoutSet) = mapIndexed { e, exercise ->
    exercise.copy(sets = exercise.sets.mapIndexed { s, set -> change(SetRef(e, s), set) })
}

/** Makes [set] of [exercise] active if it is pending, or its first pending Set when [set] is null. */
private fun List<WorkoutExercise>.activate(exercise: Int, set: Int?): List<WorkoutExercise> {
    val target = set ?: this[exercise].sets.indexOfFirst { it.status == SetStatus.Pending }
    return mapSets { ref, it ->
        if (ref == SetRef(exercise, target) && it.status == SetStatus.Pending) it.copy(status = SetStatus.Active) else it
    }
}

/** What an Exercise was last done with. */
data class Prefill(val reps: Int, val weight: Double)

/** The Program decides the reps, and the last time only fills in where it has none; the weight is always last time's. */
fun startWorkout(program: Program, names: Map<String, String>, prefill: Map<String, Prefill>, now: Long): WorkoutState {
    val exercises = program.blocks.mapIndexed { i, block ->
        fun rest(set: Int) = (block.restBetweenSets?.get(set)?.times(1000L)) ?: DEFAULT_REST_MS
        val last = prefill[block.exerciseId]
        WorkoutExercise(
            exerciseId = block.exerciseId,
            name = names[block.exerciseId] ?: block.exerciseId,
            restMs = rest(0),
            note = block.note,
            block = i,
            sets = List(block.setCount) {
                WorkoutSet(
                    reps = block.targetReps?.get(it) ?: last?.reps ?: 0,
                    weight = last?.weight ?: 0.0,
                    durationSeconds = block.durationSeconds,
                    restMs = rest(it)
                )
            }
        )
    }
    return WorkoutState(
        id = newId(),
        programId = program.id,
        programName = program.name,
        exercises = if (exercises.isEmpty()) exercises else exercises.activate(0, 0),
        rest = program.initialWarmup?.let { RestTimer(now, it.seconds * 1000L, isWarmup = true) },
        restBetweenExercisesMs = program.defaultRestBetweenExercises?.times(1000L),
        startedAt = now
    )
}

/** The Log of a finished Workout, or null when no Set was performed. */
fun WorkoutState.toLog(): Log? {
    val finishedAt = completedAt ?: return null
    val sets = exercises.flatMap { exercise ->
        exercise.completed.map { set ->
            val at = set.completedAt ?: finishedAt
            if (set.isTimed) LogSet(exercise.exerciseId, exercise.name, at,
                durationSeconds = set.confirmedDurationSeconds ?: set.durationSeconds)
            else LogSet(exercise.exerciseId, exercise.name, at,
                weight = set.confirmedWeight ?: set.weight, reps = set.confirmedReps ?: set.reps)
        }
    }
    return if (sets.isEmpty()) null else Log(id, programId, programName, startedAt, finishedAt, sets)
}

/**
 * This Program with the reps done in [workout] as its targets, or null when they already are.
 * Skipped Sets keep theirs, and added Sets, holds and Blocks without a target are left alone.
 */
fun Program.withRepsOf(workout: WorkoutState): Program? {
    val next = blocks.mapIndexed { i, block ->
        val target = block.targetReps ?: return@mapIndexed block
        // The Program may have been edited since the Workout started.
        val done = workout.ofBlock(i)?.takeIf { it.exerciseId == block.exerciseId && !it.isTimed } ?: return@mapIndexed block
        val old = List(block.setCount) { target[it] }
        val reps = old.mapIndexed { s, was ->
            done.sets.getOrNull(s)?.takeIf { it.status == SetStatus.Completed }?.let { it.confirmedReps ?: it.reps }?.takeIf { it > 0 } ?: was
        }
        if (reps == old) block
        else block.copy(targetReps = if (target.varies || reps.distinct().size > 1) PerSet(reps, true) else PerSet(reps[0]))
    }
    return if (next == blocks) null else copy(blocks = next)
}

data class RecapRow(val exercise: WorkoutExercise, val done: Int, val skipped: Int, val isPR: Boolean)

/** One line per Exercise. An Exercise with no earlier best scores no PR. */
fun WorkoutState.recap(bests: List<PR>): List<RecapRow> = exercises.map { exercise ->
    val done = exercise.completed.size
    val skipped = exercise.sets.count { it.status == SetStatus.Skipped }
    fun best(kind: PRKind) = bests.find { it.exerciseId == exercise.exerciseId && it.kind == kind }?.value
    val isPR = if (exercise.isTimed) best(PRKind.LongestHold)?.let { exercise.topHold > it } ?: false
    else if (exercise.topWeight > 0) best(PRKind.Weight)?.let { exercise.topWeight > it } ?: false
    else best(PRKind.Reps)?.let { exercise.topReps > it } ?: false
    RecapRow(exercise, done, skipped, isPR)
}
