package dev.nocfer.pwo

import dev.nocfer.pwo.domain.*
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.*
import kotlinx.serialization.json.jsonObject
import org.junit.Test

class BackupTest {
    private val squat = Exercise("squat", "Squat", Category.Strength, "barbell", 1, 10)
    private val plank = Exercise("plank", "Plank", createdAt = 1, updatedAt = 10)
    private val legDay = Program("leg", "Leg Day", "Heavy", listOf(
        Block("squat", 3, PerSet(listOf(5, 5, 3), true), PerSet(listOf(120, 180), true), note = "Belt"),
        Block("plank", durationSeconds = 45)
    ), Warmup(300), 0, 1, 10)
    private val log = Log("log-1", "leg", "Leg Day", 1000, 2000, listOf(
        LogSet("squat", "Squat", 1500, 225.0, 5), LogSet("deleted", "Hang", 1600, durationSeconds = 52)))
    private val file = writeBackup(listOf(squat, plank), listOf(legDay), listOf(log), 5)

    /** Exactly what the React Native app writes. */
    private val fromReactNative = """{"format":"pwo-backup","version":1,"createdAt":"2026-11-02T10:00:00.000Z",
      "exercises":[{"id":"e1","name":"Squat","category":"strength","icon":"barbell","createdAt":"2026-11-01T00:00:00.000Z","updatedAt":"2026-11-01T00:00:00.000Z"}],
      "programs":[{"id":"p1","name":"Legs","blocks":[{"type":"exercise","exerciseId":"e1","sets":3,"targetReps":[5,5,3],"restBetweenSets":90}],"createdAt":"2026-11-01T00:00:00.000Z","updatedAt":"2026-11-01T00:00:00.000Z","initialWarmup":{"seconds":300}}],
      "logs":[{"id":"l1","programId":"p1","programName":"Legs","startedAt":"2026-11-02T10:00:00.000Z","completedAt":"2026-11-02T11:00:00.000Z","sets":[{"exerciseId":"e1","exerciseName":"Squat","completedAt":"2026-11-02T10:10:00.000Z","weight":102.5,"reps":5}]}]}"""

    @Test fun readsAReactNativeBackup() {
        val b = readBackup(fromReactNative)
        assertEquals(PerSet(listOf(5, 5, 3), true), b.programs[0].blocks[0].targetReps)
        assertEquals(PerSet(90), b.programs[0].blocks[0].restBetweenSets)
        assertEquals(102.5, b.logs[0].sets[0].weight!!, 0.0)
        val rewritten = writeBackup(b.exercises, b.programs, b.logs, 0)
        for (kept in listOf("\"targetReps\":[5,5,3]", "\"restBetweenSets\":90", "\"type\":\"exercise\"", "\"2026-11-02T10:10:00.000Z\""))
            assertTrue(kept, kept in rewritten)
    }

    @Test fun roundTripsIntoAnEmptyStoreAndRestoresTwiceAsNothing() {
        val b = readBackup(file)
        assertEquals(RestorePlan(listOf(squat, plank), listOf(legDay), listOf(log)), planRestore(b, emptyList(), emptyList(), emptySet()))
        assertEquals(RestorePlan(emptyList(), emptyList(), emptyList()), planRestore(b, listOf(squat, plank), listOf(legDay), setOf("log-1")))
    }

    @Test fun foldsByNameAndRepointsBlocksAndSets() {
        val mine = Exercise("mine", "SQUAT", createdAt = 1, updatedAt = 1, media = Media("m.jpg", false))
        val plan = planRestore(readBackup(file), listOf(mine), emptyList(), emptySet())
        assertEquals(listOf("plank"), plan.exercises.map { it.id })
        assertEquals("mine", plan.programs[0].blocks[0].exerciseId)
        assertEquals(listOf("mine", "deleted"), plan.logs[0].sets.map { it.exerciseId })
    }

    @Test fun newerSideWinsAndMediaStays() {
        val media = Media("m.jpg", false)
        val older = squat.copy(name = "Old", updatedAt = 5, media = media)
        val newer = plank.copy(name = "Side Plank", updatedAt = 20)
        val plan = planRestore(readBackup(file), listOf(older, newer), listOf(legDay.copy(updatedAt = 11)), emptySet())
        assertEquals(listOf(squat.copy(media = media)), plan.exercises)
        assertTrue(plan.programs.isEmpty())
    }

    @Test fun aRenameFreesItsNameBeforeNamesMatch() {
        val renamed = squat.copy(name = "Zquat", updatedAt = 20)
        val fresh = Exercise("new", "Squat", createdAt = 1, updatedAt = 1)
        val b = readBackup(writeBackup(listOf(fresh, renamed), emptyList(), emptyList(), 0))
        assertEquals(setOf("squat", "new"), planRestore(b, listOf(squat), emptyList(), emptySet()).exercises.map { it.id }.toSet())
    }

    @Test fun refusesDamagedFiles() {
        val exercise1 = listOf(R.string.library_backup_exercise, 1)
        val log1 = listOf(R.string.library_backup_log, 1)
        val cases = mapOf(
            "{\"format\": \"pwo-ba" to listOf(R.string.library_backup_not_ours),
            "[{\"name\":\"x\"}]" to listOf(R.string.library_backup_not_ours),
            file.replace("\"version\":1", "\"version\":0") to listOf(R.string.library_backup_no_version),
            file.replace("\"version\":1", "\"version\":2") to listOf(R.string.library_backup_newer),
            file.replace("\"logs\":", "\"nope\":") to listOf(R.string.library_backup_missing, R.string.library_backup_logs),
            file.replace("\"name\":\"Squat\"", "\"name\":\"\"") to listOf(R.string.library_backup_invalid) + exercise1 + R.string.library_name_missing,
            file.replace("\"name\":\"Squat\"", "\"name\":{}") to listOf(R.string.library_backup_unreadable) + exercise1,
            file.replace("\"id\":\"plank\"", "\"id\":\"\"") to listOf(R.string.library_backup_no_id, R.string.library_backup_exercise, 2),
            file.replace("\"id\":\"plank\"", "\"id\":\"squat\"") to listOf(R.string.library_backup_repeated, R.string.library_backup_exercises),
            file.replace("\"id\":\"plank\"", "\"id\":\"other\"") to listOf(R.string.library_backup_invalid, R.string.library_backup_program, 1, R.string.library_backup_unknown_exercise, "Leg Day"),
            file.replace(",\"reps\":5", "") to listOf(R.string.library_backup_invalid) + log1 + R.string.library_backup_bad_set,
            file.replace("1970-01-01T00:00:02.000Z", "yesterday") to listOf(R.string.library_backup_unreadable) + log1
        )
        for ((contents, reason) in cases) assertEquals(reason, assertThrows(BackupError::class.java) { readBackup(contents) }.text.flat())
    }

    /** The ids and arguments of a Message, in order, with the Messages inside it opened up. */
    private fun Message.flat(): List<Any> = listOf(id) + args.flatMap { if (it is Message) it.flat() else listOf(it) }

    @Test fun sharesAProgramWithExerciseNames() {
        val text = encodeShare(legDay, mapOf("squat" to "Squat"))
        assertFalse("updatedAt" in text)
        val shared = decodeShare(text)
        assertEquals("Squat", shared.blocks[0].exerciseName)
        assertEquals(legDay.blocks[0].targetReps, shared.blocks[0].targetReps)
        for (bad in listOf("hello", "{}", """{"name":"X","blocks":[]}""")) assertThrows(BackupError::class.java) { decodeShare(bad) }
    }

    // ---- Progress ----

    private val zone = ZoneId.of("Europe/Rome")
    private fun at(day: String, hour: Int = 10) = LocalDate.parse(day).atTime(hour, 0).atZone(zone).toInstant().toEpochMilli()
    private fun logOn(day: String, vararg sets: Triple<Double, Int, Int>) = Log(day, "p", "P", at(day), at(day, 11),
        sets.map { (w, r, h) -> LogSet("e", "E", at(day, h), w, r) })

    @Test fun prsKeepTheFirstTimeABestWasReached() {
        val prs = listOf(logOn("2026-11-02", Triple(100.0, 5, 10)), logOn("2026-11-03", Triple(100.0, 5, 10), Triple(0.0, 20, 10))).prs()
        val weight = prs.single { it.kind == PRKind.Weight }
        assertEquals(at("2026-11-02"), weight.achievedAt)
        assertEquals(116.7, prs.single { it.kind == PRKind.OneRepMax }.value, 0.0)
        assertEquals(20.0, prs.single { it.kind == PRKind.Reps }.value, 0.0)
    }

    @Test fun streakAndWeekFollowLocalDays() {
        val logs = listOf("2026-11-01", "2026-11-02", "2026-11-03").map { logOn(it, Triple(50.0, 10, 10)) }
        assertEquals(3, logs.streak(LocalDate.parse("2026-11-03"), zone))
        assertEquals(3, logs.streak(LocalDate.parse("2026-11-04"), zone))
        assertEquals(0, logs.streak(LocalDate.parse("2026-11-05"), zone))
        assertEquals(2, logs.inWeekOf(LocalDate.parse("2026-11-04"), zone).size)
    }

    @Test fun progressionAndTrend() {
        val logs = listOf(logOn("2026-10-01", Triple(50.0, 5, 10)), logOn("2026-11-02", Triple(100.0, 5, 10), Triple(80.0, 8, 10)), logOn("2026-11-03", Triple(0.0, 12, 10)))
        val points = logs.progression("e", 30, LocalDate.parse("2026-11-03"), zone)
        assertEquals(listOf(DayPoint(LocalDate.parse("2026-11-02"), 13, 100.0), DayPoint(LocalDate.parse("2026-11-03"), 12, null)), points)
        assertEquals(10.0, trend(listOf(100.0, 110.0))!!, 0.0)
        assertNull(trend(listOf(1.0)))
        assertEquals(Prefill(12, 0.0), logs.prefill()["e"])
    }

    /** Written by the React Native app's own exporter: the path users' history takes into this app. */
    @Test
    fun readsABackupTheReactNativeAppWrote() {
        val text = javaClass.getResource("/rn-backup.json")!!.readText()
        val backup = readBackup(text)
        val plan = planRestore(backup, emptyList(), emptyList(), emptySet())
        assertEquals(listOf(3, 2, 1), listOf(plan.exercises.size, plan.programs.size, plan.logs.size))
        val program = plan.programs.single { it.name != "Bare" }
        assertEquals(PerSet(listOf(5, 5, 3), true), program.blocks[0].targetReps)
        assertEquals(PerSet(listOf(120, 180), true), program.blocks[0].restBetweenSets)
        assertEquals(45, program.blocks[1].durationSeconds)
        assertEquals(300, program.initialWarmup?.seconds)
        assertEquals(0, program.defaultRestBetweenExercises)
        assertEquals(listOf(102.5, 0.0, null), plan.logs.single().sets.map { it.weight })
        assertEquals(52, plan.logs.single().sets[2].durationSeconds)
        // Nothing lost on the way back out, either: same JSON apart from when it was made and 0 written as 0.0.
        fun fields(s: String) = json.parseToJsonElement(s).jsonObject - "createdAt"
        assertEquals(fields(text), fields(writeBackup(plan.exercises, plan.programs, plan.logs, 0).replace("\"weight\":0.0", "\"weight\":0")))
    }

    /** Once crashed on every start: the missing date was an Int beside the other's Long. */
    @Test fun aProgramNeverDoneSortsAfterOneThatWas() {
        val done = Program(id = "done", name = "B", blocks = emptyList())
        val new = Program(id = "new", name = "A", blocks = emptyList())
        val log = Log(id = "l", programId = "done", programName = "B", startedAt = 1, completedAt = 2, sets = emptyList())
        assertEquals(listOf(done, new), listOf(new, done).byUse(listOf(log)))
    }
}
