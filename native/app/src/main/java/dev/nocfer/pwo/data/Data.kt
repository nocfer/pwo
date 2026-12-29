package dev.nocfer.pwo.data

import dev.nocfer.pwo.domain.*

/** One consistent picture of the store, with what screens derive from it worked out up front, off the main thread. */
class Data(val exercises: List<Exercise>, val programs: List<Program>, val logs: List<Log>) {
    val exerciseById = exercises.associateBy { it.id }
    val names = exercises.associate { it.id to it.name }
    val prefill = logs.prefill()
    val prs = logs.prs()
    val byUse = programs.byUse(logs)
    /** What was done last time, Set by Set, for each Exercise. */
    val lastSets: Map<String, List<LogSet>> = buildMap {
        for (log in logs.sortedByDescending { it.completedAt })
            for ((id, sets) in log.sets.groupBy { it.exerciseId }) putIfAbsent(id, sets)
    }
}
