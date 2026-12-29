package dev.nocfer.pwo.domain

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.intOrNull

/**
 * A Backup: every Exercise, Program and Log as one versioned JSON file, in the format the
 * React Native app wrote. Restoring adds what is missing and keeps whichever side of a record
 * was updated last; see [planRestore]. A file that isn't wholly readable is refused.
 */
private const val FORMAT = "pwo-backup"
private const val VERSION = 1

val json = Json { ignoreUnknownKeys = true; explicitNulls = false }

@Serializable
data class Backup(
    val format: String,
    val version: Int,
    val createdAt: Millis,
    val exercises: List<Exercise>,
    val programs: List<Program>,
    val logs: List<Log>
)

class BackupError(message: String) : Exception(message)

fun writeBackup(exercises: List<Exercise>, programs: List<Program>, logs: List<Log>, now: Long): String =
    json.encodeToString(Backup.serializer(), Backup(FORMAT, VERSION, now, exercises, programs, logs))

/** Throws a [BackupError] saying why, unless [contents] is a Backup this build can restore. */
fun readBackup(contents: String): Backup {
    val file = try { json.parseToJsonElement(contents) as? JsonObject } catch (_: SerializationException) { null }
    if (file == null || (file["format"] as? JsonPrimitive)?.content != FORMAT) throw BackupError("This file is not a PWO backup.")
    val version = (file["version"] as? JsonPrimitive)?.intOrNull
    if (version == null || version < 1) throw BackupError("This backup is damaged: it has no format version.")
    if (version > VERSION) throw BackupError("This backup was made by a newer version of PWO. Update the app to restore it.")

    fun damaged(why: String): Nothing = throw BackupError("This backup is damaged: $why")
    fun <T> list(name: String, id: (T) -> String, decode: (JsonElement) -> T, problem: (T) -> String?): List<T> {
        val items = file[name] as? kotlinx.serialization.json.JsonArray ?: damaged("its $name are missing.")
        val read = items.mapIndexed { i, element ->
            val kind = "${name.dropLast(1)} ${i + 1}"
            val item = try { decode(element) } catch (_: IllegalArgumentException) { damaged("$kind can't be read.") }
            if (id(item).isBlank()) damaged("$kind has no id.")
            problem(item)?.let { damaged("$kind: $it.") }
            item
        }
        if (read.distinctBy(id).size != read.size) damaged("its $name repeat an id.")
        return read
    }

    val exercises = list("exercises", Exercise::id, { json.decodeFromJsonElement<Exercise>(it) }) { exerciseProblem(it.name, it.icon) }
    val known = exercises.mapTo(HashSet()) { it.id }
    val programs = list("programs", Program::id, { json.decodeFromJsonElement<Program>(it) }) { p ->
        programProblem(p) ?: "\"${p.name}\" uses an exercise missing from the backup".takeIf { p.blocks.any { it.exerciseId !in known } }
    }
    val logs = list("logs", Log::id, { json.decodeFromJsonElement<Log>(it) }) { log ->
        "a set is missing or unreadable".takeIf { log.sets.isEmpty() || !log.sets.all(LogSet::isValid) }
    }
    return Backup(FORMAT, version, 0, exercises, programs, logs)
}

/** Reps with a weight, or a hold: exactly one of the two. */
val LogSet.isValid: Boolean
    get() = exerciseId.isNotBlank() &&
        if (durationSeconds != null) durationSeconds >= 0 && weight == null && reps == null
        else weight != null && weight.isFinite() && weight >= 0 && reps != null && reps >= 0

/** What a restore writes. Exercises and Programs replace the record with the same id. */
data class RestorePlan(val exercises: List<Exercise>, val programs: List<Program>, val logs: List<Log>)

/**
 * Records match by id and the newer side wins. A backup Exercise with an unknown id but a local
 * Exercise's name (in any case) folds into the local one, and its Blocks and Sets follow.
 * Logs already here are kept. Media is never touched (ADR-0006).
 */
fun planRestore(backup: Backup, exercises: List<Exercise>, programs: List<Program>, logIds: Set<String>): RestorePlan {
    val local = exercises.associateByTo(LinkedHashMap()) { it.id }
    val survivor = HashMap<String, String>()
    val changed = ArrayList<Exercise>()
    fun namesake(e: Exercise) = local.values.find { it.id != e.id && it.name.equals(e.name, ignoreCase = true) }

    // Known ids first, so a rename frees its old name before names match.
    val (known, unknown) = backup.exercises.partition { it.id in local }
    for (e in known) {
        survivor[e.id] = e.id
        val mine = local.getValue(e.id)
        if (e.updatedAt <= mine.updatedAt || namesake(e) != null) continue
        changed += e.copy(media = mine.media).also { local[e.id] = it }
    }
    for (e in unknown) {
        val same = namesake(e)
        survivor[e.id] = same?.id ?: e.id
        if (same == null) changed += e.also { local[e.id] = it }
    }

    val updatedAt = programs.associate { it.id to it.updatedAt }
    return RestorePlan(
        exercises = changed,
        programs = backup.programs.filter { p -> updatedAt[p.id]?.let { p.updatedAt > it } ?: true }
            .map { p -> p.copy(blocks = p.blocks.map { it.copy(exerciseId = survivor.getValue(it.exerciseId), exerciseName = null) }) },
        logs = backup.logs.filter { it.id !in logIds }
            .map { log -> log.copy(sets = log.sets.map { it.copy(exerciseId = survivor[it.exerciseId] ?: it.exerciseId) }) }
    )
}

/** A Program as QR text. Each Block carries its Exercise's name, since ids differ per device. */
fun encodeShare(program: Program, names: Map<String, String>): String {
    val shared = program.copy(blocks = program.blocks.map { it.copy(exerciseName = names[it.exerciseId]) })
    val fields = json.encodeToJsonElement(Program.serializer(), shared) as JsonObject
    return JsonObject(fields - listOf("id", "createdAt", "updatedAt")).toString()
}

fun decodeShare(text: String): Program {
    val program = try { json.decodeFromString<Program>(text) } catch (_: IllegalArgumentException) { null }
    if (program == null || programProblem(program) != null) throw BackupError("This code isn't a PWO program.")
    return program.copy(id = "", createdAt = 0, updatedAt = 0)
}
