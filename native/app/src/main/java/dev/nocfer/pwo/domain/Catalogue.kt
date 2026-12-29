package dev.nocfer.pwo.domain

import kotlinx.serialization.Serializable

private const val ID_PREFIX = "opengym:"

/** One movement in the Catalogue. Read-only: adding it makes an Exercise of the user's own. */
@Serializable
data class CatalogueEntry(
    val id: String,
    private val name: String,
    val description: String,
    val instructions: List<String>,
    val category: String,
    val bodyPart: String,
    val equipment: String,
    val target: String,
    val secondaryMuscles: List<String> = emptyList(),
    val textSource: String? = null,
    private val hold: Boolean = false
) {
    /**
     * The id its Exercise gets on every device. A Backup or a shared Program then matches it by
     * id, and adding it again after a delete brings its history back.
     */
    val exerciseId get() = ID_PREFIX + id
    val title: String by lazy { titleCase(name) }
    /** The source marks held stretches and planks, but none of its yoga poses. */
    val isTimed get() = hold || category == "yoga"
    val kind get() = when (category) {
        "cardio" -> Category.Cardio
        "mobility", "stretching", "yoga", "pilates", "rehab" -> Category.Flexibility
        "combat" -> Category.Skill
        else -> Category.Strength
    }
    val area get() = Area.entries.first { bodyPart in it.bodyParts }
    val gear get() = Gear.entries.firstOrNull { equipment in it.equipment } ?: Gear.Other

    fun toExercise(now: Long) = Exercise(exerciseId, title, kind, when (kind) {
        Category.Cardio -> "heart"
        Category.Flexibility -> "body"
        Category.Skill -> "medal"
        Category.Strength -> "barbell"
    }, now, now)
}

/** A Block with the starting values every added Exercise gets. */
fun newBlock(exerciseId: String, timed: Boolean = false) =
    if (timed) Block(exerciseId, 3, restBetweenSets = PerSet(60), durationSeconds = 30) else Block(exerciseId, 3, PerSet(10), PerSet(60))

enum class Area(val label: String, vararg val bodyParts: String) {
    Chest("Chest", "chest"), Back("Back", "back"), Shoulders("Shoulders", "shoulders"),
    Arms("Arms", "upper arms", "lower arms"), Legs("Legs", "upper legs", "lower legs"), Core("Core", "waist"),
    FullBody("Full body", "full body"), Cardio("Cardio", "cardio"), Neck("Neck", "neck")
}

/** In the order a tie is broken: what most gyms have, first. */
enum class Gear(val label: String, vararg val equipment: String) {
    Barbell("Barbell", "barbell", "olympic barbell", "ez barbell", "trap bar"), Dumbbell("Dumbbell", "dumbbell"),
    Bodyweight("Bodyweight", "body weight"), Cable("Cable", "cable"),
    Machine("Machine", "leverage machine", "smith machine", "sled machine", "assisted"),
    Kettlebell("Kettlebell", "kettlebell"), Band("Band", "band", "resistance band"),
    Suspension("Suspension", "suspension trainer"), Other("Other")
}

@Serializable
private class CatalogueFile(val entries: List<CatalogueEntry>)

/** The built-in collection of movements, bundled with the app (ADR-0008). */
class Catalogue(val entries: List<CatalogueEntry>) {
    private val byExerciseId = entries.associateBy { it.exerciseId }
    private val byName = entries.associateBy { nameKey(it.title) }
    private val indexed = entries.map(::Indexed)

    operator fun get(exerciseId: String) = byExerciseId[exerciseId]

    /** The entry [exercise] was added from, or the one a hand-made Exercise is named after. */
    fun of(exercise: Exercise) = byExerciseId[exercise.id] ?: byName[nameKey(exercise.name)]

    /** Entries matching every word of [query], the likeliest first. */
    fun search(query: String, area: Area? = null, gear: Gear? = null, kind: Category? = null): List<CatalogueEntry> {
        val words = words(query).flatMap { SHORTHAND[it] ?: listOf(it) }.map(::singular)
        return indexed.asSequence()
            .filter { (area == null || it.entry.area == area) && (gear == null || it.entry.gear == gear) && (kind == null || it.entry.kind == kind) }
            .mapNotNull { item -> item.misses(words)?.let { it to item } }
            .sortedWith(compareBy({ it.first }, { it.second.rank }, { it.second.entry.gear }, { it.second.entry.title }, { it.second.entry.id }))
            .map { it.second.entry }.toList()
    }

    private class Indexed(val entry: CatalogueEntry) {
        private val name = words(entry.title)
        /** "pushup" finds "push-up" and "push up". */
        private val joined = name.joinToString("")
        private val rest = with(entry) { listOf(category, bodyPart, equipment, target, area.label, gear.label) + secondaryMuscles }.flatMap(::words)

        /** Plain strength movements before stretches, common ones and short names before variations. */
        val rank = name.size + (if ("v" in name) 3 else 0) + (if (entry.textSource == "exercisedb") 0 else 1) + entry.kind.ordinal * 3

        /** How many of [words] are only in its muscles or equipment, or null when one is nowhere. */
        fun misses(words: List<String>): Int? {
            var misses = 0
            for (word in words) {
                if (name.any { it.startsWith(word) } || word.length > 3 && word in joined) continue
                if (rest.none { it.startsWith(word) }) return null
                misses++
            }
            return misses
        }
    }

    companion object {
        fun read(text: String) = Catalogue(json.decodeFromString<CatalogueFile>(text).entries)
    }
}

private val SHORTHAND = mapOf(
    "ohp" to listOf("overhead", "press"), "rdl" to listOf("romanian", "deadlift"),
    "db" to listOf("dumbbell"), "bb" to listOf("barbell"), "kb" to listOf("kettlebell"), "bodyweight" to listOf("body", "weight")
)

/** Runs of letters and digits. A Regex here took four seconds over the whole Catalogue on Android. */
private inline fun forEachWord(text: String, action: (start: Int, end: Int) -> Unit) {
    var start = -1
    for (i in 0..text.length) {
        val inWord = i < text.length && (text[i].isLetterOrDigit() || text[i] == '\'')
        if (inWord && start < 0) start = i
        else if (!inWord && start >= 0) { action(start, i); start = -1 }
    }
}

private fun words(text: String) = buildList { text.lowercase().let { t -> forEachWord(t) { start, end -> add(t.substring(start, end)) } } }
/** The same for "Pull Up" and "Pull-Up", so the Catalogue never adds a second one. */
fun nameKey(name: String) = words(name).joinToString("").ifEmpty { name }

/** The user's own Exercise for [entry], if they have one. */
fun List<Exercise>.own(entry: CatalogueEntry) = find { it.id == entry.exerciseId } ?: nameKey(entry.title).let { key -> find { nameKey(it.name) == key } }

private fun singular(word: String) = if (word.length > 2 && word.endsWith("s") && !word.endsWith("ss")) word.dropLast(1) else word

private val SMALL_WORDS = setOf("a", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to", "v", "with")

/** The source writes names in lower case. */
private fun titleCase(name: String): String {
    val out = StringBuilder(name.replace('_', ' '))
    forEachWord(name) { start, end ->
        val word = name.substring(start, end)
        if (word == "ez" || word == "jm") out.setRange(start, end, word.uppercase())
        else if (start == 0 || word !in SMALL_WORDS) out[start] = out[start].uppercaseChar()
    }
    return out.toString()
}
