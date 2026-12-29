package dev.nocfer.pwo.domain

private fun reps(id: String, name: String, sets: Int, reps: Int, rest: Int) =
    Block("opengym:$id", sets, PerSet(reps), PerSet(rest), exerciseName = name)

private fun hold(id: String, name: String, sets: Int, seconds: Int, rest: Int) =
    Block("opengym:$id", sets, restBetweenSets = PerSet(rest), durationSeconds = seconds, exerciseName = name)

/** Programs offered while there are none. Added like a shared one, which makes their Exercises from the Catalogue. */
val STARTERS = listOf(
    Program(name = "Full Body Barbell", description = "The main lifts, for a gym with a rack and a bench.", blocks = listOf(
        reps("0043", "Barbell Full Squat", 3, 5, 150), reps("0025", "Barbell Bench Press", 3, 5, 150),
        reps("0027", "Barbell Bent Over Row", 3, 8, 120), reps("0085", "Barbell Romanian Deadlift", 3, 8, 120),
        hold("0463", "Front Plank", 3, 30, 60)
    )),
    Program(name = "Full Body Dumbbells", description = "Everything with dumbbells and a bench.", blocks = listOf(
        reps("1760", "Dumbbell Goblet Squat", 3, 10, 90), reps("0289", "Dumbbell Bench Press", 3, 10, 90),
        reps("0293", "Dumbbell Bent Over Row", 3, 10, 90), reps("1459", "Dumbbell Romanian Deadlift", 3, 10, 90),
        reps("0405", "Dumbbell Seated Shoulder Press", 3, 10, 90)
    )),
    Program(name = "No Equipment", description = "At home, with nothing but some floor.", blocks = listOf(
        reps("3948", "Air Squat", 3, 15, 60), reps("0662", "Push-Up", 3, 8, 60), reps("0612", "Lunge", 3, 10, 60),
        reps("3436", "Superman", 3, 12, 60), hold("0463", "Front Plank", 3, 30, 60)
    ))
)

/** Catalogue ids of what the starters use: the suggestions before anyone searches. */
val COMMON_LIFTS = STARTERS.flatMap { it.blocks }.map { it.exerciseId }.distinct()
