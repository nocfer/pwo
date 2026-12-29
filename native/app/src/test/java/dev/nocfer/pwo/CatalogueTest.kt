package dev.nocfer.pwo

import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*
import java.io.File
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.*
import org.junit.Test

/** Against the bundled file itself, so a changed file that breaks search or storage fails here. */
class CatalogueTest {
    private val catalogue = Catalogue.read(File("src/main/assets/catalogue/english.json").readText())
    private val italian = Catalogue.read(File("src/main/assets/catalogue/italian.json").readText())
    private fun top(query: String, n: Int = 5, from: Catalogue = catalogue) = from.search(query).take(n).map { it.title }

    @Test fun everyEntryCanBecomeAnExercise() = listOf(catalogue, italian).forEach { catalogue ->
        assertEquals(5632, catalogue.entries.size)
        assertEquals(5632, catalogue.entries.distinctBy { it.exerciseId }.size)
        for (e in catalogue.entries) {
            val exercise = e.toExercise(0)
            assertNull(e.title, exerciseProblem(exercise.name, exercise.icon))
            assertNotNull(e.area)
            assertTrue(e.title, e.description.isNotBlank() && e.instructions.isNotEmpty())
        }
    }

    @Test fun startersMatchTheCatalogue() {
        assertEquals(listOf(
            "Barbell Full Squat", "Barbell Bench Press", "Barbell Bent Over Row", "Barbell Romanian Deadlift", "Front Plank",
            "Dumbbell Goblet Squat", "Dumbbell Bench Press", "Dumbbell Bent Over Row", "Dumbbell Romanian Deadlift", "Dumbbell Seated Shoulder Press",
            "Air Squat", "Push-Up", "Lunge", "Superman"
        ), COMMON_LIFTS.map { catalogue[it]?.title })
        for (catalogue in listOf(catalogue, italian)) for (starter in STARTERS) {
            for (block in starter.blocks) assertEquals(catalogue[block.exerciseId]?.isTimed, block.isTimed)
            val program = Program(name = "P", blocks = starter.blocks)
            assertEquals(starter.blocks.map { catalogue[it.exerciseId]!!.title }, decodeShare(encodeShare(program, catalogue.names(program))).blocks.map { it.exerciseName })
        }
    }

    @Test fun italianCoversEverything() {
        for ((en, it) in catalogue.entries.zip(italian.entries)) {
            assertEquals(en.copy(description = "", instructions = emptyList()).toString().substringBefore(", localName"),
                it.copy(description = "", instructions = emptyList()).toString().substringBefore(", localName"))
            assertEquals(en.title, it.englishTitle)
            assertEquals(en.instructions.size, it.instructions.size)
            assertNotEquals(en.description, it.description)
        }
        val vocabulary = json.parseToJsonElement(File("src/main/assets/catalogue/italian.json").readText()).jsonObject["words"]!!.jsonObject
        val used = italian.entries.flatMap { listOf(it.category, it.bodyPart, it.equipment, it.target) + it.secondaryMuscles } + Area.entries.map { it.label } + Gear.entries.map { it.label }
        assertEquals(emptySet<String>(), used.toSet() - vocabulary.keys)
        assertEquals("Petto", italian.say(Area.Chest.label))
        assertEquals("Chest", catalogue.say(Area.Chest.label))
        assertEquals("Curl con bilanciere EZ", italian["opengym:0447"]?.title)
    }

    @Test fun italianSearchFindsWhatPeopleType() {
        for ((query, expected) in listOf(
            "panca piana" to "Panca piana con bilanciere", "stacco" to "Stacco da terra con bilanciere", "stacchi" to "Stacco da terra con bilanciere",
            "squat" to "Squat", "trazioni" to "Trazioni alla sbarra", "curl con i manubri" to "Curl bicipiti con manubri", "curl manubrio" to "Curl bicipiti con manubri",
            "flessioni" to "Piegamenti", "piegamento" to "Piegamenti", "rematore bilanciere" to "Rematore a busto piegato con bilanciere", "affondi" to "Affondo",
            "bench press" to "Panca piana con bilanciere", "deadlift" to "Stacco da terra con bilanciere", "rdl" to "Stacco rumeno con bilanciere",
            "push ups" to "Piegamenti", "pressa" to "Leg press multipower", "lento avanti" to "Military press in piedi con bilanciere", "pullup" to "Trazioni alla sbarra"
        )) assertTrue("$query -> ${top(query, from = italian)}", expected in top(query, from = italian))
        assertEquals("Squat", top("squat", from = italian).first())
        for (word in listOf("flessioni", "croci", "spinte", "pressa", "rematore", "rdl")) {
            val named = italian.entries.filter { Regex("\\b$word\\b") in it.title.lowercase() }
            assertTrue(word, named.isNotEmpty() && italian.search(word).containsAll(named))
        }
        assertTrue(italian.search("manubri").take(50).all { it.gear == Gear.Dumbbell })
        // The one other muscle of that name is the "retto femorale", in the quads.
        assertTrue(italian.search("femorali").all { "hamstrings" in it.secondaryMuscles + it.target || "hamstring" in it.englishTitle.lowercase() || "retto femorale" in it.title })
        assertTrue(italian.search("leg curl femorali").isNotEmpty())
        assertEquals(top("più", from = italian), top("piu", from = italian))
        assertTrue(top("più", from = italian).isNotEmpty())
        assertTrue("part of another word", italian.search("anca").none { it.title == "Panca piana con bilanciere" })
        assertTrue(italian.search("zzz").isEmpty())
        assertEquals(5632, italian.search(" ").size)
        assertEquals(5632, Gear.entries.sumOf { italian.search("", gear = it).size })
    }

    @Test fun oneExercisePerNameInBothLanguages() {
        val bench = italian["opengym:0025"]!!
        val added = bench.toExercise(0)
        assertEquals("Panca piana con bilanciere", added.name)
        for (name in listOf("panca piana con bilanciere", "Barbell Bench-Press")) {
            val mine = added.copy(id = "abc", name = name)
            assertEquals(mine, listOf(mine).own(bench))
            assertEquals(mine, Data(listOf(mine), emptyList(), emptyList()).own(bench))
            assertEquals(bench, italian.of(mine))
        }
        assertEquals("added in the other language", added, listOf(added).own(catalogue["opengym:0025"]!!))
        assertNull(listOf(added.copy(id = "abc", name = "Barbell Squat")).own(bench))
        for (e in italian.entries) assertEquals(nameKey(e.title), italian.of(e.toExercise(0).copy(id = "abc"))?.let { nameKey(it.title) })
    }

    @Test fun searchFindsWhatPeopleType() {
        for ((query, expected) in listOf(
            "bench press" to "Barbell Bench Press", "press bench barbell" to "Barbell Bench Press",
            "barbell row" to "Barbell Bent Over Row", "pushup" to "Push-Up", "push ups" to "Push-Up", "pull up" to "Pull-Up",
            "rdl" to "Barbell Romanian Deadlift", "deadlift" to "Barbell Deadlift", "hip thrusts" to "Barbell Hip Thrust"
        )) assertTrue("$query -> ${top(query)}", expected in top(query))
        assertTrue(catalogue.search("hamstrings").isNotEmpty())
        assertTrue(catalogue.search("zzz").isEmpty())
        assertEquals(5632, catalogue.search(" ").size)
    }

    @Test fun filtersNarrowIt() {
        val found = catalogue.search("press", Area.Chest, Gear.Dumbbell)
        assertTrue(found.isNotEmpty() && found.all { it.bodyPart == "chest" && it.equipment == "dumbbell" })
        assertEquals(5632, Gear.entries.sumOf { catalogue.search("", gear = it).size })
    }

    @Test fun holdsStartTimed() {
        fun entry(title: String) = catalogue.entries.first { it.title == title }
        assertTrue(entry("Front Plank").isTimed)
        assertTrue(entry("Downward Facing Dog Adho Mukha Svanasana").isTimed)
        assertFalse(entry("Barbell Bench Press").isTimed)
        assertEquals(30, newBlock("x", timed = true).durationSeconds)
        assertNull(programProblem(Program(name = "P", blocks = listOf(newBlock("x"), newBlock("y", true)))))
    }

    @Test fun anExerciseFindsItsEntry() {
        val bench = catalogue["opengym:0025"]!!
        val mine = bench.toExercise(0)
        assertEquals(bench, catalogue.of(mine.copy(name = "Flat bench")))
        assertEquals("a hand-made one matches by name", "Barbell Bench Press", catalogue.of(mine.copy(id = "abc", name = "barbell bench press"))?.title)
        assertEquals("Pull-Up", catalogue.of(mine.copy(id = "abc", name = "Pull Up"))?.title)
        assertNull(catalogue.of(mine.copy(id = "abc", name = "My lift")))
        val pullUp = catalogue.entries.first { it.title == "Pull-Up" }
        val own = mine.copy(id = "abc", name = "Pull Up")
        assertEquals("no second one is offered", own, Data(listOf(own), emptyList(), emptyList()).own(pullUp))
        assertNull(Data(listOf(mine), emptyList(), emptyList()).own(pullUp))
    }
}
