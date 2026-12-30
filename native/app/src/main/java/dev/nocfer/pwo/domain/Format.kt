package dev.nocfer.pwo.domain

import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DecimalFormatSymbols
import java.util.Locale
import kotlin.math.roundToInt

/** M:SS, or H:MM:SS past an hour. */
fun formatClock(ms: Long): String {
    val total = maxOf(0, ms / 1000)
    val (h, m, s) = Triple(total / 3600, total % 3600 / 60, total % 60)
    return if (h > 0) "%d:%02d:%02d".format(Locale.ROOT, h, m, s) else "%d:%02d".format(Locale.ROOT, m, s)
}

/** A countdown shows 0:01 until the very end, so it rounds up. */
fun formatCountdown(ms: Long) = formatClock(maxOf(0, ms) + 999)

/** At most two decimals, none when whole: 60, 62.5, or 62,5 where a comma is the decimal mark. */
fun formatKg(kg: Double, locale: Locale = Locale.getDefault()): String =
    BigDecimal(kg).setScale(2, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString().replace('.', decimalMark(locale))

fun decimalMark(locale: Locale = Locale.getDefault()): Char = if (DecimalFormatSymbols.getInstance(locale).decimalSeparator == ',') ',' else '.'

fun initials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    return when (parts.size) {
        0 -> "?"
        1 -> parts[0].take(2)
        else -> "${parts.first().first()}${parts.last().first()}"
    }.uppercase()
}

/** Whether [block]'s own Rest is ever used: between its Sets, or before it when the Program has no Rest of its own between Blocks. */
fun Program.usesRestOf(block: Block) = block.setCount > 1 || defaultRestBetweenExercises == null

private const val SECONDS_PER_REP = 4

/** Rough length of a Workout: work, Rest between Sets, Rest between Blocks, Warm-up. */
fun Program.estimatedMinutes(): Int {
    val blockSeconds = blocks.sumOf { block ->
        val work = block.durationSeconds?.times(block.setCount)
            ?: ((block.targetReps?.total(block.setCount) ?: 0) * SECONDS_PER_REP)
        work + (block.restBetweenSets ?: PerSet(60)).total(block.setCount - 1)
    }
    val between = (1 until blocks.size).sumOf { defaultRestBetweenExercises ?: blocks[it].restBetweenSets?.get(0) ?: 60 }
    return maxOf(1, ((blockSeconds + between + (initialWarmup?.seconds ?: 0)) / 60.0).roundToInt())
}
