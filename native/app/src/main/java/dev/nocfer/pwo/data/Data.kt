package dev.nocfer.pwo.data

import dev.nocfer.pwo.domain.*

/** One consistent picture of the store, with what screens derive from it worked out up front, off the main thread. */
class Data(val exercises: List<Exercise>, val programs: List<Program>, val logs: List<Log>) {
    val exerciseById = exercises.associateBy { it.id }
    private val exerciseByName = exercises.associateBy { nameKey(it.name) }
    val names = exercises.associate { it.id to it.name }
    val prefill = logs.prefill()
    val prs = logs.prs()
    val byUse = programs.byUse(logs)
    /** [List.own], from the maps above: long lists ask it for every row. */
    fun own(entry: CatalogueEntry) = exerciseById[entry.exerciseId] ?: entry.nameKeys.firstNotNullOfOrNull { exerciseByName[it] }
    /** What was done last time, Set by Set, for each Exercise. */
    val lastSets: Map<String, List<LogSet>> = buildMap {
        for (log in logs.sortedByDescending { it.completedAt })
            for ((id, sets) in log.sets.groupBy { it.exerciseId }) putIfAbsent(id, sets)
    }
}
