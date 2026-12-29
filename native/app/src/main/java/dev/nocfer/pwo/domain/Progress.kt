package dev.nocfer.pwo.domain

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters
import kotlin.math.roundToInt

/**
 * Every aggregate the app shows, computed from Logs and never stored (ADR-0002).
 * ponytail: works over all Logs in memory, fine for tens of thousands of Sets. Move the sums
 * into SQL if Statistics ever feels slow.
 */

enum class PRKind(val label: String) {
    Weight("Heaviest weight"), OneRepMax("Estimated 1RM"), Volume("Best set volume"), Reps("Most reps"), LongestHold("Longest hold")
}

data class PR(val exerciseId: String, val exerciseName: String, val kind: PRKind, val value: Double, val achievedAt: Long, val set: LogSet)

fun Long.toLocalDate(zone: ZoneId): LocalDate = Instant.ofEpochMilli(this).atZone(zone).toLocalDate()
fun LocalDate.weekStart(): LocalDate = with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

val Log.seconds get() = Math.round((completedAt - startedAt) / 1000.0)
val Log.reps get() = sets.sumOf { it.reps ?: 0 }
val Log.volume get() = sets.sumOf { (it.weight ?: 0.0) * (it.reps ?: 0) }

/** A hold scores only its length and a bodyweight Set only its reps. 1RM is Epley's. */
private fun scores(set: LogSet): List<Pair<PRKind, Double>> {
    set.durationSeconds?.let { return listOf(PRKind.LongestHold to it.toDouble()) }
    val weight = set.weight ?: 0.0
    val reps = set.reps ?: 0
    return buildList {
        add(PRKind.Reps to reps.toDouble())
        if (weight > 0) {
            add(PRKind.Weight to weight)
            add(PRKind.Volume to weight * reps)
            if (reps > 0) add(PRKind.OneRepMax to Math.round(weight * (1 + reps / 30.0) * 10) / 10.0)
        }
    }
}

/** The current PR of each kind per Exercise, newest first. A later tie doesn't move one. */
fun List<Log>.prs(): List<PR> {
    val best = LinkedHashMap<Pair<String, PRKind>, PR>()
    val names = HashMap<String, String>()
    for (set in sortedBy { it.id }.flatMap { it.sets }.sortedBy { it.completedAt }) {
        names[set.exerciseId] = set.exerciseName
        for ((kind, value) in scores(set)) {
            val key = set.exerciseId to kind
            if (value > (best[key]?.value ?: 0.0)) best[key] = PR(set.exerciseId, "", kind, value, set.completedAt, set)
        }
    }
    return best.values.map { it.copy(exerciseName = names.getValue(it.exerciseId)) }
        .sortedWith(compareByDescending<PR> { it.achievedAt }.thenBy { it.kind })
}

/** Consecutive days with a Workout, back from today, or from yesterday if today has none yet. */
fun List<Log>.streak(today: LocalDate, zone: ZoneId): Int {
    val days = mapTo(HashSet()) { it.completedAt.toLocalDate(zone) }
    var day = if (today in days) today else today.minusDays(1)
    var streak = 0
    while (day in days) { streak++; day = day.minusDays(1) }
    return streak
}

/** The Logs of the Monday-to-Sunday week holding [day]. */
fun List<Log>.inWeekOf(day: LocalDate, zone: ZoneId): List<Log> {
    val start = day.weekStart()
    return filter { it.completedAt.toLocalDate(zone) in start..start.plusDays(6) }
}

data class DayPoint(val date: LocalDate, val reps: Int, val topWeight: Double?)

/** One point per day the Exercise was done for reps in the last [days] days. */
fun List<Log>.progression(exerciseId: String, days: Int, today: LocalDate, zone: ZoneId): List<DayPoint> =
    flatMap { it.sets }
        .filter { it.exerciseId == exerciseId && it.reps != null }
        .groupBy { it.completedAt.toLocalDate(zone) }
        .filterKeys { it > today.minusDays(days.toLong()) }
        .toSortedMap()
        .map { (date, sets) -> DayPoint(date, sets.sumOf { it.reps ?: 0 }, sets.mapNotNull { it.weight }.filter { it > 0 }.maxOrNull()) }

/** Percent change of the second half's average over the first half's; null with too little data. */
fun trend(values: List<Double>): Double? {
    if (values.size < 2) return null
    val first = values.take(values.size / 2).average()
    val second = values.drop(values.size / 2).average()
    return if (first > 0) ((second - first) / first * 1000).roundToInt() / 10.0 else null
}

/** What to fill a new Workout's Sets with: each Exercise's last Set done for reps. */
fun List<Log>.prefill(): Map<String, Prefill> =
    flatMap { it.sets }.filter { it.reps != null }.sortedBy { it.completedAt }
        .associate { it.exerciseId to Prefill(it.reps!!, it.weight ?: 0.0) }

/** Exercises logged for reps, most recently done first. */
fun List<Log>.trainedExercises(): List<Pair<String, String>> =
    flatMap { it.sets }.filter { it.reps != null }.sortedByDescending { it.completedAt }
        .distinctBy { it.exerciseId }.map { it.exerciseId to it.exerciseName }

/** Programs with the most recently and often used first, then by name. */
fun List<Program>.byUse(logs: List<Log>): List<Program> {
    val recent = logs.sortedByDescending { it.completedAt }.take(20)
    return sortedWith(
        compareByDescending<Program> { p -> recent.firstOrNull { it.programId == p.id }?.completedAt ?: 0L }
            .thenByDescending { p -> recent.count { it.programId == p.id } }
            .thenBy { it.name.lowercase() }
    )
}
