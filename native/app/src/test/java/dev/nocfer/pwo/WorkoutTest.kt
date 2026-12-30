package dev.nocfer.pwo

import dev.nocfer.pwo.domain.*
import dev.nocfer.pwo.domain.SetStatus.*
import dev.nocfer.pwo.ui.withSets
import org.junit.Assert.*
import org.junit.Test
import java.util.Locale

class WorkoutTest {
    private fun set(status: SetStatus = Pending, reps: Int = 10, weight: Double = 60.0, hold: Int? = null) =
        WorkoutSet(reps, weight, status, durationSeconds = hold,
            confirmedReps = reps.takeIf { status == Completed || status == Editing },
            confirmedWeight = weight.takeIf { status == Completed || status == Editing })

    private fun exercise(id: String, vararg sets: WorkoutSet) = WorkoutExercise(id, id.uppercase(), sets.toList())
    private fun state(vararg exercises: WorkoutExercise, rest: RestTimer? = null, exercise: Int = 0, set: Int = 0) =
        WorkoutState("w", "p", "Test", exercises.toList(), exercise, set, rest, startedAt = 1000)

    private val two = state(
        exercise("a", set(Active), set(), set()),
        exercise("b", set(reps = 8, weight = 80.0), set(reps = 8, weight = 80.0))
    )

    private fun WorkoutState.statuses() = exercises.map { e -> e.sets.map { it.status } }
    private fun WorkoutState.on(vararg actions: Action) = actions.fold(this, ::reduce)

    @Test fun nextPendingScansForwardThenWraps() {
        assertEquals(SetRef(0, 1), nextPending(two.exercises, SetRef(0, 0)))
        val wrap = listOf(exercise("a", set(), set(Completed)), exercise("b", set(Completed), set(Completed)))
        assertEquals(SetRef(0, 0), nextPending(wrap, SetRef(1, 1)))
        assertNull(nextPending(listOf(exercise("a", set(Completed)), exercise("b", set(Skipped))), SetRef(0, 0)))
        assertNull(nextPending(emptyList(), SetRef(0, 0)))
    }

    @Test fun expandMovesTheActiveSet() {
        val next = two.on(Action.Expand(1))
        assertEquals(listOf(listOf(Pending, Pending, Pending), listOf(Active, Pending)), next.statuses())
        assertSame(two, two.on(Action.Expand(0)))
        assertEquals(listOf(Pending, Pending, Active), two.on(Action.Expand(0, 2)).statuses()[0])
        val locked = state(exercise("a", set(Skipped), set(Active)))
        assertEquals(listOf(Skipped, Pending), locked.on(Action.Expand(0, 0)).statuses()[0])
    }

    @Test fun changeIgnoresLockedSets() {
        assertEquals(12, two.on(Action.Change(SetRef(0, 0), 12, 70.0)).set!!.reps)
        for (status in listOf(Completed, Skipped)) {
            val locked = state(exercise("a", set(status)))
            assertSame(locked, locked.on(Action.Change(SetRef(0, 0), 99, 99.0)))
        }
    }

    @Test fun confirmAdvancesAndStartsRest() {
        val at = two.copy(exercises = two.exercises.map { it.copy(restMs = 90_000) })
        val next = at.on(Action.Confirm(SetRef(0, 0), 5000))
        assertEquals(listOf(Completed, Active, Pending), next.statuses()[0])
        assertEquals(RestTimer(5000, 90_000), next.rest)
        assertEquals(5000L, next.exercises[0].sets[0].completedAt)
    }

    @Test fun aSecondConfirmDoesNothing() {
        val next = two.on(Action.Confirm(SetRef(0, 0), 5000))
        assertSame(next, next.on(Action.Confirm(SetRef(0, 0), 6000)))
    }

    @Test fun restBetweenExercisesUsesTheProgramsOwnWhenSet() {
        val last = state(exercise("a", set(Active)).copy(restMs = 30_000), exercise("b", set()).copy(restMs = 120_000))
        assertEquals(120_000L, last.on(Action.Confirm(SetRef(0, 0), 0)).rest!!.durationMs)
        assertEquals(45_000L, last.copy(restBetweenExercisesMs = 45_000).on(Action.Confirm(SetRef(0, 0), 0)).rest!!.durationMs)
        assertNull(last.copy(restBetweenExercisesMs = 0).on(Action.Confirm(SetRef(0, 0), 0)).rest)
    }

    @Test fun aSingleSetHasOneRestThatOnlyCountsBetweenExercises() {
        val three = Block("a", 3, PerSet(5), PerSet(listOf(90, 120), true))
        val one = three.withSets(1)
        assertEquals(PerSet(90), one.restBetweenSets)
        val program = Program(name = "P", blocks = listOf(three, one))
        assertTrue(program.usesRestOf(one))
        val own = program.copy(defaultRestBetweenExercises = 60)
        assertFalse(own.usesRestOf(one))
        assertTrue(own.usesRestOf(three))
    }

    @Test fun editingKeepsTimeAndRestAndRevertsWhenAbandoned() {
        val logged = two.on(Action.Confirm(SetRef(0, 0), 5000), Action.EndRest, Action.Edit(SetRef(0, 0)))
        assertEquals(listOf(Editing, Pending, Pending), logged.statuses()[0])
        val changed = logged.on(Action.Change(SetRef(0, 0), 12, 70.0))
        val again = changed.on(Action.Confirm(SetRef(0, 0), 9000))
        assertEquals(listOf(Completed, Active, Pending), again.statuses()[0])
        assertEquals(12, again.exercises[0].sets[0].confirmedReps)
        assertEquals(5000L, again.exercises[0].sets[0].completedAt)
        assertNull("an edit is not a new Set, so it starts no Rest", again.rest)
        assertEquals(10, changed.on(Action.Expand(1)).exercises[0].sets[0].reps)
        assertSame(two, two.on(Action.Edit(SetRef(0, 0))))
    }

    @Test fun theLastSetWaitsForTheUserToFinish() {
        val last = state(exercise("a", set(Completed), set(Active)), set = 1)
        for (done in listOf(last.on(Action.Confirm(SetRef(0, 1), 9999)), last.on(Action.Skip(SetRef(0, 1))))) {
            assertFalse(done.isCompleted)
            assertTrue(done.isAllDone)
            assertNull(done.current)
            assertNull(done.rest)
        }
        val done = last.on(Action.Confirm(SetRef(0, 1), 9999))
        assertEquals("the wait doesn't count as training", 9999L, done.on(Action.Finish(500_000)).completedAt)
        val more = done.on(Action.AddSet(0))
        assertEquals(listOf(Completed, Completed, Active), more.statuses()[0])
        assertEquals(SetRef(0, 2), more.current)
    }

    @Test fun lookingBackKeepsTheNextSetInSight() {
        val s = state(exercise("a", set(Completed), set(Completed)), exercise("b", set(Completed), set(Active)), exercise("c", set()), exercise = 1, set = 1)
        for (back in listOf(s.on(Action.Expand(0)), s.on(Action.Edit(SetRef(0, 1))), s.on(Action.Edit(SetRef(1, 0))))) {
            assertEquals(SetRef(1, 1), back.current)
            assertEquals(2, back.nextExercise)
            val logged = back.on(Action.Confirm(SetRef(1, 1), 5000))
            assertEquals(listOf(listOf(Completed, Completed), listOf(Completed, Completed), listOf(Active)), logged.statuses())
        }
    }

    @Test fun finishSkipsWhatIsLeftAndRevertsEdits() {
        val done = state(exercise("a", set(Editing, reps = 10).copy(reps = 99), set(), set(Active))).on(Action.Finish(9))
        assertEquals(listOf(Completed, Skipped, Skipped), done.statuses()[0])
        assertEquals(10, done.exercises[0].sets[0].reps)
    }

    @Test fun skippingADifferentSetKeepsTheActiveOne() {
        val next = two.on(Action.Skip(SetRef(1, 0)))
        assertEquals(listOf(listOf(Active, Pending, Pending), listOf(Skipped, Pending)), next.statuses())
        assertEquals(0, next.exerciseIndex)
    }

    @Test fun reopenActivatesOnlyWhenNothingElseIs() {
        val resting = RestTimer(0, 60_000)
        val idle = state(exercise("a", set(Completed)), exercise("b", set(Completed)), rest = resting, exercise = 1)
        val next = idle.on(Action.Reopen(SetRef(0, 0)))
        assertEquals(Active, next.exercises[0].sets[0].status)
        assertEquals(0, next.exerciseIndex)
        assertNull(next.rest)
        val busy = state(exercise("a", set(Completed), set(Active)), set = 1).on(Action.Reopen(SetRef(0, 0)))
        assertEquals(listOf(Pending, Active), busy.statuses()[0])
    }

    @Test fun addSetCopiesTheLastOneAndKeepsTheHoldTarget() {
        assertEquals(set(reps = 8, weight = 80.0), two.on(Action.AddSet(1)).exercises[1].sets.last())
        val held = state(exercise("a", set(Active, hold = 45), set(hold = 45)))
            .on(Action.Confirm(SetRef(0, 0), 5000, heldSeconds = 18), Action.AddSet(0))
        assertEquals(18, held.exercises[0].sets[0].confirmedDurationSeconds)
        assertEquals(45, held.exercises[0].sets[0].durationSeconds)
        assertEquals(45, held.exercises[0].sets.last().durationSeconds)
    }

    @Test fun moveOnlySwapsUntouchedUpcomingExercises() {
        val s = state(exercise("a", set(Active)), exercise("b", set()), exercise("c", set()))
        assertEquals(listOf("a", "c", "b"), s.on(Action.Move(1, 2)).exercises.map { it.exerciseId })
        for (bad in listOf(Action.Move(2, 3), Action.Move(1, -1), Action.Move(0, 1), Action.Move(1, 0))) assertSame(s, s.on(bad))
    }

    @Test fun extendRestAddsFifteenSecondsUpToTheCap() {
        fun extended(startedAt: Long) = two.copy(rest = RestTimer(startedAt, 60_000)).on(Action.ExtendRest(0)).rest!!.startedAt
        assertEquals(16_000L, extended(1000))
        assertEquals(840_000L, extended(830_000))
        assertEquals(850_000L, extended(850_000))
        assertSame(two, two.on(Action.ExtendRest(0)))
    }

    @Test fun aPausedRestKeepsWhatWasLeft() {
        val resting = two.copy(rest = RestTimer(1000, 60_000))
        val paused = resting.on(Action.PauseRest(21_000))
        assertNull("nothing to arm an alarm for", paused.rest!!.endsAt)
        assertEquals(40_000L, paused.rest!!.leftMs(500_000))
        assertSame(paused, paused.on(Action.PauseRest(30_000)))
        assertEquals(540_000L, paused.on(Action.ResumeRest(500_000)).rest!!.endsAt)
        assertEquals(555_000L, paused.on(Action.ExtendRest(400_000), Action.ResumeRest(500_000)).rest!!.endsAt)
        assertSame(resting, resting.on(Action.ResumeRest(5000)))
        assertSame("at zero only the alarm ends it", resting, resting.on(Action.PauseRest(61_000)))
    }

    @Test fun nextExerciseSkipsFinishedOnesAndWraps() {
        val at = state(exercise("a", set()), exercise("b", set(Active)), exercise("c", set(Completed)), exercise = 1)
        assertEquals(0, at.nextExercise)
        assertEquals(SetRef(1, 0), at.current)
        assertNull(state(exercise("a", set(Active))).nextExercise)
    }

    @Test fun startTakesRepsFromTheProgramAndWeightFromTheLastTime() {
        val program = Program("p", "Push", blocks = listOf(
            Block("bench", sets = 3, targetReps = PerSet(listOf(12, 10), true), restBetweenSets = PerSet(listOf(90, 60), true)),
            Block("fly", sets = 2, targetReps = PerSet(15)), Block("plank", durationSeconds = 45), Block("free", sets = 1)
        ), initialWarmup = Warmup(300))
        val fresh = startWorkout(program, mapOf("bench" to "Bench"), emptyMap(), 1000)
        assertEquals(listOf(12, 10, 10), fresh.exercises[0].sets.map { it.reps })
        assertEquals(listOf(90_000L, 60_000L, 60_000L), fresh.exercises[0].sets.map { it.restMs })
        assertEquals(listOf(Active, Pending, Pending), fresh.statuses()[0])
        assertEquals(listOf("Bench", "fly"), fresh.exercises.take(2).map { it.name })
        assertEquals(45, fresh.exercises[2].sets.single().durationSeconds)
        assertEquals(RestTimer(1000, 300_000, isWarmup = true), fresh.rest)
        val again = startWorkout(program, emptyMap(), mapOf("bench" to Prefill(8, 185.0), "free" to Prefill(7, 0.0)), 0)
        assertEquals(listOf(12, 10, 10), again.exercises[0].sets.map { it.reps })
        assertTrue(again.exercises[0].sets.all { it.weight == 185.0 })
        assertEquals(7, again.exercises[3].sets.single().reps)
    }

    @Test fun theProgramCanTakeTheRepsThatWereDone() {
        val program = Program("p", "Pull", blocks = listOf(
            Block("a", sets = 2, targetReps = PerSet(10)), Block("b", sets = 3, targetReps = PerSet(10)),
            Block("a", sets = 1, targetReps = PerSet(5)), Block("free", sets = 1), Block("plank", durationSeconds = 45)))
        val start = startWorkout(program, emptyMap(), emptyMap(), 0)
        fun WorkoutState.log(e: Int, s: Int, reps: Int) = on(Action.Change(SetRef(e, s), reps, 0.0), Action.Confirm(SetRef(e, s), 1))
        val same = start.log(0, 0, 10).log(0, 1, 10).log(1, 0, 0).log(3, 0, 20).on(Action.Confirm(SetRef(4, 0), 1), Action.Finish(9))
        assertNull("skipped, zero, free and held Sets change nothing", program.withRepsOf(same))
        // The second "a" moves up before it is done.
        val done = start.on(Action.Move(1, 2)).log(0, 0, 12).log(0, 1, 12).log(1, 0, 6).log(2, 0, 11).on(Action.AddSet(2), Action.Finish(9))
        val updated = program.withRepsOf(done)!!
        assertEquals(listOf(PerSet(12), PerSet(listOf(11, 10, 10), true), PerSet(6), null, null), updated.blocks.map { it.targetReps })
        assertNull(updated.withRepsOf(done))
        val saved = start.copy(exercises = start.exercises.map { it.copy(block = null) }).log(0, 0, 12).on(Action.Finish(9))
        assertEquals("started before Workouts knew their Blocks", PerSet(listOf(12, 10), true), program.withRepsOf(saved)!!.blocks[0].targetReps)
        assertNull("another Exercise is there now", program.copy(blocks = listOf(Block("z", targetReps = PerSet(1)))).withRepsOf(done))
    }

    @Test fun atBodyweightTheBestIsTheReps() {
        val old = listOf(Log("l", "p", "P", 0, 1, listOf(LogSet("a", "A", 1, 0.0, 10))))
        fun row(reps: Int) = state(exercise("a", set(Completed, reps, 0.0))).recap(old.prs()).single()
        assertEquals(12, row(12).exercise.topReps)
        assertEquals(listOf(true, false), listOf(row(12).isPR, row(10).isPR))
    }

    @Test fun recapFlagsOnlyRealPRs() {
        val done = state(
            exercise("a", set(Completed, 5, 160.0), set(Skipped)), exercise("b", set(Completed, 5, 300.0)),
            exercise("p", set(Completed, hold = 70)), exercise("s", set(Skipped), set(Skipped))
        )
        val old = listOf(Log("l", "p", "P", 0, 1, listOf(
            LogSet("a", "A", 1, 150.0, 5), LogSet("p", "P", 1, durationSeconds = 60))))
        val rows = done.recap(old.prs())
        assertEquals(listOf(true, false, true, false), rows.map { it.isPR })
        assertEquals(RecapRow(done.exercises[0], done = 1, skipped = 1, isPR = true), rows[0])
        assertEquals(RecapRow(done.exercises[2], done = 1, skipped = 0, isPR = true), rows[2])
        assertEquals(listOf(0, 2), listOf(rows[3].done, rows[3].skipped))
        assertEquals(2300.0, done.volume, 0.0)
    }

    @Test fun logHoldsOnlyPerformedSets() {
        assertNull(two.on(Action.Finish(5)).toLog())
        val log = two.on(Action.Confirm(SetRef(0, 0), 5), Action.Finish(9)).toLog()!!
        assertEquals(listOf(LogSet("a", "A", 5, 60.0, 10)), log.sets)
    }

    @Test fun clocks() {
        assertEquals("1:30", formatClock(90_000))
        assertEquals("1:01:01", formatClock(3_661_000))
        assertEquals("0:01", formatCountdown(1))
        assertEquals("0:00", formatCountdown(-5))
        assertEquals("62.5", formatKg(62.5, Locale.ENGLISH))
        assertEquals("62,5", formatKg(62.5, Locale.ITALIAN))
        assertEquals("100", formatKg(100.0))
    }
}
