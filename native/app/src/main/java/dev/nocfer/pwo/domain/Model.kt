package dev.nocfer.pwo.domain

import java.time.Instant
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeFormatterBuilder
import java.util.UUID
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Transient
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlin.math.roundToInt

/** An epoch-millisecond instant, written to a Backup as `2026-11-02T10:00:00.000Z`. */
typealias Millis = @Serializable(IsoMillis::class) Long

object IsoMillis : KSerializer<Long> {
    private val format: DateTimeFormatter = DateTimeFormatterBuilder().appendInstant(3).toFormatter()
    override val descriptor = PrimitiveSerialDescriptor("IsoMillis", PrimitiveKind.STRING)
    override fun serialize(encoder: Encoder, value: Long) =
        encoder.encodeString(format.format(Instant.ofEpochMilli(value)))

    override fun deserialize(decoder: Decoder): Long = try {
        Instant.parse(decoder.decodeString()).toEpochMilli()
    } catch (e: java.time.DateTimeException) {
        throw SerializationException("has an unreadable date", e)
    }
}

/**
 * A prescription that is either one value for every Set or a value per Set. In JSON it is a
 * number or an array, the shape Backups and shared Programs already use.
 */
@Serializable(PerSetSerializer::class)
data class PerSet(val values: List<Int>, val varies: Boolean) {
    constructor(value: Int) : this(listOf(value), false)

    /** The value for a Set; a short list repeats its last value. */
    operator fun get(set: Int): Int = values.getOrNull(set) ?: values.lastOrNull() ?: 0
    fun total(count: Int): Int = (0 until count).sumOf { this[it] }
}

object PerSetSerializer : KSerializer<PerSet> {
    override val descriptor = JsonPrimitive.serializer().descriptor
    override fun serialize(encoder: Encoder, value: PerSet) {
        if (value.varies) encoder.encodeSerializableValue(ListSerializer(Int.serializer()), value.values)
        else (encoder as JsonEncoder).encodeInt(value.values.first())
    }

    override fun deserialize(decoder: Decoder): PerSet {
        fun number(p: Any?) = (p as? JsonPrimitive)?.takeUnless { it.isString }?.doubleOrNull?.roundToInt()
            ?: throw SerializationException("has a value that is not a number")
        return when (val element = (decoder as JsonDecoder).decodeJsonElement()) {
            is JsonArray -> PerSet(element.map(::number), true)
            else -> PerSet(number(element))
        }
    }
}

enum class Category {
    @SerialName("strength") Strength,
    @SerialName("cardio") Cardio,
    @SerialName("flexibility") Flexibility,
    @SerialName("skill") Skill
}

/** A photo or short video of an Exercise. Device-only: never in a Backup (ADR-0006). */
data class Media(val fileName: String, val isVideo: Boolean)

@Serializable
data class Exercise(
    val id: String,
    val name: String,
    val category: Category? = null,
    val icon: String? = null,
    val createdAt: Millis,
    val updatedAt: Millis,
    @Transient val media: Media? = null
)

@Serializable
data class Block(
    val exerciseId: String,
    val sets: Int? = null,
    val targetReps: PerSet? = null,
    val restBetweenSets: PerSet? = null,
    val durationSeconds: Int? = null,
    val note: String? = null,
    /** Only in a shared Program, so another device can match or create the Exercise. */
    val exerciseName: String? = null,
    @kotlinx.serialization.EncodeDefault val type: String = "exercise"
) {
    val setCount get() = sets ?: 1
    val isTimed get() = durationSeconds != null
}

@Serializable data class Warmup(val seconds: Int)

@Serializable
data class Program(
    val id: String = "",
    val name: String,
    val description: String? = null,
    val blocks: List<Block>,
    val initialWarmup: Warmup? = null,
    val defaultRestBetweenExercises: Int? = null,
    val createdAt: Millis = 0,
    val updatedAt: Millis = 0
)

/** Reps against a weight in kg (0 is bodyweight), or a hold of [durationSeconds]. */
@Serializable
data class LogSet(
    val exerciseId: String,
    val exerciseName: String,
    val completedAt: Millis,
    val weight: Double? = null,
    val reps: Int? = null,
    val durationSeconds: Int? = null
)

/** The immutable record of a finished Workout. Names are copied, not looked up. */
@Serializable
data class Log(
    val id: String,
    val programId: String,
    val programName: String,
    val startedAt: Millis,
    val completedAt: Millis,
    val sets: List<LogSet>
)

fun newId(): String = UUID.randomUUID().toString()
