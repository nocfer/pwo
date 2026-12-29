package dev.nocfer.pwo.domain

import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient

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
    private val hold: Boolean = false,
    /** The name in the file's own language, already with its capital letters. None in the English file. */
    private val localName: String? = null
) {
    /** Category, muscles and equipment stay in English in every file, because the app sorts by them. This puts them into words. */
    @Transient internal var vocabulary: Map<String, String> = emptyMap()
    fun say(value: String) = vocabulary[value] ?: value

    /**
     * The id its Exercise gets on every device. A Backup or a shared Program then matches it by
     * id, and adding it again after a delete brings its history back.
     */
    val exerciseId get() = ID_PREFIX + id
    val englishTitle: String by lazy { titleCase(name) }
    val title get() = localName ?: englishTitle
    /** What an Exercise of the user's may be called to be this one: they may have made it in the other language. */
    val nameKeys by lazy { listOf(title, englishTitle).map(::nameKey).distinct() }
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
private class CatalogueFile(val entries: List<CatalogueEntry>, val words: Map<String, String> = emptyMap())

/** The built-in collection of movements, bundled with the app (ADR-0008). */
class Catalogue(val entries: List<CatalogueEntry>, private val vocabulary: Map<String, String> = emptyMap()) {
    init { entries.forEach { it.vocabulary = vocabulary } }
    private val byExerciseId = entries.associateBy { it.exerciseId }
    /** A few English names are another entry's Italian one, and then the title counts. */
    private val byName = entries.associateBy { nameKey(it.englishTitle) } + entries.associateBy { nameKey(it.title) }
    private val indexed = entries.map(::Indexed)

    /** The label of an [Area] or a [Gear] in the Catalogue's language. */
    fun say(label: String) = vocabulary[label] ?: label

    operator fun get(exerciseId: String) = byExerciseId[exerciseId]

    /** The entry [exercise] was added from, or the one a hand-made Exercise is named after. */
    fun of(exercise: Exercise) = byExerciseId[exercise.id] ?: byName[nameKey(exercise.name)]

    /** The names [encodeShare] needs for a Program made only of entries. */
    fun names(program: Program) = program.blocks.mapNotNull { byExerciseId[it.exerciseId] }.associate { it.exerciseId to it.title }

    /** Entries matching every word of [query], the likeliest first. */
    fun search(query: String, area: Area? = null, gear: Gear? = null, kind: Category? = null): List<CatalogueEntry> {
        val typed = if (vocabulary.isEmpty()) words(query) else italianWords(query.replace("lento avanti", "military press", ignoreCase = true)).let { all -> all.filter { it !in ITALIAN_SMALL_WORDS }.ifEmpty { all } }
        val words = typed.flatMap { w -> (SHORTHAND[w] ?: (if (vocabulary.isEmpty()) null else ITALIAN_SHORTHAND[w]) ?: listOf(w)).map { Term(it, w) } }
        return indexed.asSequence()
            .filter { (area == null || it.entry.area == area) && (gear == null || it.entry.gear == gear) && (kind == null || it.entry.kind == kind) }
            .mapNotNull { item -> item.misses(words)?.let { it to item } }
            .sortedWith(compareBy({ it.first }, { it.second.rank }, { it.second.entry.gear }, { it.second.entry.title }, { it.second.entry.id }))
            .map { it.second.entry }.toList()
    }

    /** A word being searched for, and what was [typed] when that is shorthand for it. */
    private class Term(val text: String, val typed: String) {
        val singular = singular(text)
        val stem = italianStem(text)
    }

    /** A word of an Italian text. */
    private class ItalianWord(val text: String) {
        private val stem = italianStem(text)
        /** Not a prefix of the stem: "core" must not find "corda". A few names do use what is shorthand in the others. */
        fun matches(word: Term) = text.startsWith(word.text) || stem == word.stem || text.startsWith(word.typed)
    }

    /** The English words count in every language: lifters say "bench press" in Italian too. */
    private inner class Indexed(val entry: CatalogueEntry) {
        private val name = words(entry.englishTitle)
        /** "pushup" finds "push-up" and "push up". */
        private val joined = name.joinToString("")
        private val facts = with(entry) { listOf(category, bodyPart, equipment, target, area.label, gear.label) + secondaryMuscles }
        private val rest = facts.flatMap(::words)
        private val italianName = if (vocabulary.isEmpty()) emptyList() else italianWords(entry.title).map(::ItalianWord)
        private val italianRest = if (vocabulary.isEmpty()) emptyList() else facts.flatMap { italianWords(say(it)) }.map(::ItalianWord)
        /** Italian words are often inside joined English ones: "alto" in "medial to". */
        private val joinedFrom = if (vocabulary.isEmpty()) 4 else 5

        /** Plain strength movements before stretches, common ones and short names before variations. */
        val rank = name.size + (if ("v" in name) 3 else 0) + (if (entry.textSource == "exercisedb") 0 else 1) + entry.kind.ordinal * 3

        /** How many of [words] are only in its muscles or equipment, or null when one is nowhere. An Italian name of just these words comes first. */
        fun misses(words: List<Term>): Int? {
            var misses = 0
            for (word in words) {
                val english = word.singular
                if (name.any { it.startsWith(english) } || english.length >= joinedFrom && english in joined || italianName.any { it.matches(word) }) continue
                if (rest.none { it.startsWith(english) } && italianRest.none { it.matches(word) }) return null
                misses++
            }
            return if (italianName.size == words.size && italianName.all { n -> words.any(n::matches) }) -1 else misses
        }
    }

    companion object {
        fun read(text: String) = json.decodeFromString<CatalogueFile>(text).let { Catalogue(it.entries, it.words) }
    }
}

private val SHORTHAND = mapOf(
    "ohp" to listOf("overhead", "press"), "rdl" to listOf("romanian", "deadlift"),
    "db" to listOf("dumbbell"), "bb" to listOf("barbell"), "kb" to listOf("kettlebell"), "bodyweight" to listOf("body", "weight")
)

/** What the names call it, for what lifters also call it. Part of a word is enough: "remat" is "rematore" and "remata". */
private val ITALIAN_SHORTHAND = mapOf(
    "flessioni" to listOf("piegamenti"), "spinte" to listOf("distensioni"), "croci" to listOf("aperture"),
    "pressa" to listOf("leg", "press"), "rematore" to listOf("remat"), "remata" to listOf("remat")
)

private val ITALIAN_SMALL_WORDS = ("a ad ai al all alla alle allo agli con d da dal dall dalla dalle dai di del dell della delle dello dei degli " +
    "e ed gli i il in l la le lo nei nel nell nella nelle per su sui sul sull sulla sulle un una uno").split(' ').toSet()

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

/** "all'indietro" is two words, and accents are optional. */
private fun italianWords(text: String) = words(String(CharArray(text.length) {
    when (val c = text[it].lowercaseChar()) {
        'à', 'á' -> 'a'; 'è', 'é' -> 'e'; 'ì', 'í' -> 'i'; 'ò', 'ó' -> 'o'; 'ù', 'ú' -> 'u'
        '\'', '’' -> ' '
        else -> c
    }
}))

/** The same for "manubrio" and "manubri", "panca" and "panche". */
private fun italianStem(word: String) =
    if (word.length > 3) word.trimEnd { it in "aeiou" }.removeSuffix("h").ifEmpty { word } else word

/** The same for "Pull Up" and "Pull-Up", so the Catalogue never adds a second one. */
fun nameKey(name: String) = words(name).joinToString("").ifEmpty { name }

/** The user's own Exercise for [entry], if they have one. */
fun List<Exercise>.own(entry: CatalogueEntry) = find { it.id == entry.exerciseId } ?: entry.nameKeys.firstNotNullOfOrNull { key -> find { nameKey(it.name) == key } }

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
