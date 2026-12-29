package dev.nocfer.pwo.domain

import androidx.annotation.StringRes
import dev.nocfer.pwo.R

private fun reps(id: String, sets: Int, reps: Int, rest: Int) = Block("opengym:$id", sets, PerSet(reps), PerSet(rest))

private fun hold(id: String, sets: Int, seconds: Int, rest: Int) = Block("opengym:$id", sets, restBetweenSets = PerSet(rest), durationSeconds = seconds)

/** A ready-made Program. Its Exercises are named by the Catalogue, so everything is in the app's language. */
class Starter(@StringRes val name: Int, @StringRes val description: Int, val blocks: List<Block>)

/** Programs offered while there are none. Added like a shared one, which makes their Exercises from the Catalogue. */
val STARTERS = listOf(
    Starter(R.string.catalogue_starter_barbell, R.string.catalogue_starter_barbell_hint, listOf(
        // Squat, bench press, row, Romanian deadlift, plank.
        reps("0043", 3, 5, 150), reps("0025", 3, 5, 150), reps("0027", 3, 8, 120), reps("0085", 3, 8, 120), hold("0463", 3, 30, 60)
    )),
    Starter(R.string.catalogue_starter_dumbbells, R.string.catalogue_starter_dumbbells_hint, listOf(
        // Goblet squat, bench press, row, Romanian deadlift, shoulder press.
        reps("1760", 3, 10, 90), reps("0289", 3, 10, 90), reps("0293", 3, 10, 90), reps("1459", 3, 10, 90), reps("0405", 3, 10, 90)
    )),
    Starter(R.string.catalogue_starter_no_equipment, R.string.catalogue_starter_no_equipment_hint, listOf(
        // Air squat, push-up, lunge, superman, plank.
        reps("3948", 3, 15, 60), reps("0662", 3, 8, 60), reps("0612", 3, 10, 60), reps("3436", 3, 12, 60), hold("0463", 3, 30, 60)
    ))
)

/** Catalogue ids of what the starters use: the suggestions before anyone searches. */
val COMMON_LIFTS = STARTERS.flatMap { it.blocks }.map { it.exerciseId }.distinct()
