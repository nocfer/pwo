package dev.nocfer.pwo

import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*
import java.io.File
import org.junit.Assert.*
import org.junit.Test

/** Against the bundled file itself, so a changed file that breaks search or storage fails here. */
class CatalogueTest {
    private val catalogue = Catalogue.read(File("src/main/assets/catalogue/english.json").readText())
    private fun top(query: String, n: Int = 5) = catalogue.search(query).take(n).map { it.title }

    @Test fun everyEntryCanBecomeAnExercise() {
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
        for (program in STARTERS) for (block in program.blocks) {
            val entry = catalogue[block.exerciseId]
            assertEquals(entry?.title, block.exerciseName)
            assertEquals(entry?.isTimed, block.isTimed)
            assertEquals(program.blocks.size, decodeShare(encodeShare(program, program.blocks.associate { it.exerciseId to it.exerciseName!! })).blocks.size)
        }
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
