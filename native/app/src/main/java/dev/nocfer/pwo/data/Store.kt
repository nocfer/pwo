package dev.nocfer.pwo.data

import android.content.Context
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Relation
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Upsert
import androidx.room.withTransaction
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

/** The LocalStore: the only copy of the user's data, so every schema change needs a migration. */

@Entity(tableName = "exercises", indices = [Index("name", unique = true)])
data class ExerciseRow(
    @PrimaryKey val id: String,
    @ColumnInfo(collate = ColumnInfo.NOCASE) val name: String,
    val category: Category?,
    val icon: String?,
    val createdAt: Long,
    val updatedAt: Long,
    val mediaFile: String?,
    val mediaIsVideo: Boolean
)

@Entity(tableName = "programs")
data class ProgramRow(
    @PrimaryKey val id: String,
    val name: String,
    val description: String?,
    val warmupSeconds: Int?,
    val restBetweenExercises: Int?,
    val createdAt: Long,
    val updatedAt: Long
)

/** The foreign key is what stops an Exercise a Program uses from being deleted. */
@Entity(
    tableName = "blocks",
    primaryKeys = ["programId", "position"],
    indices = [Index("exerciseId")],
    foreignKeys = [
        ForeignKey(ProgramRow::class, ["id"], ["programId"], onDelete = ForeignKey.CASCADE),
        ForeignKey(ExerciseRow::class, ["id"], ["exerciseId"], onDelete = ForeignKey.RESTRICT)
    ]
)
data class BlockRow(
    val programId: String,
    val position: Int,
    val exerciseId: String,
    val sets: Int?,
    val targetReps: PerSet?,
    val restBetweenSets: PerSet?,
    val durationSeconds: Int?,
    val note: String?
)

@Entity(tableName = "logs", indices = [Index("completedAt")])
data class LogRow(
    @PrimaryKey val id: String,
    val programId: String,
    val programName: String,
    val startedAt: Long,
    val completedAt: Long
)

@Entity(
    tableName = "log_sets",
    primaryKeys = ["logId", "position"],
    foreignKeys = [ForeignKey(LogRow::class, ["id"], ["logId"])]
)
data class LogSetRow(val logId: String, val position: Int, @Embedded val set: LogSet)

/** The one in-flight Workout, as JSON: it is only ever read and written whole. */
@Entity(tableName = "active_workout")
data class ActiveWorkoutRow(@PrimaryKey val id: Int = 0, val json: String)

data class ProgramWithBlocks(
    @Embedded val program: ProgramRow,
    @Relation(parentColumn = "id", entityColumn = "programId") val blocks: List<BlockRow>
)

data class LogWithSets(
    @Embedded val log: LogRow,
    @Relation(parentColumn = "id", entityColumn = "logId") val sets: List<LogSetRow>
)

class Converters {
    @TypeConverter fun perSet(value: PerSet?): String? = value?.let { json.encodeToString(PerSet.serializer(), it) }
    @TypeConverter fun perSet(text: String?): PerSet? = text?.let { json.decodeFromString(PerSet.serializer(), it) }
}

@Dao
interface StoreDao {
    @Query("SELECT * FROM exercises ORDER BY name") fun exercises(): Flow<List<ExerciseRow>>
    @Transaction @Query("SELECT * FROM programs ORDER BY name COLLATE NOCASE, id") fun programs(): Flow<List<ProgramWithBlocks>>
    @Transaction @Query("SELECT * FROM logs ORDER BY completedAt DESC") fun logs(): Flow<List<LogWithSets>>

    @Upsert suspend fun put(row: ExerciseRow)
    @Upsert suspend fun put(row: ProgramRow)
    @Insert suspend fun insertBlocks(rows: List<BlockRow>)
    @Query("DELETE FROM blocks WHERE programId = :id") suspend fun clearBlocks(id: String)
    @Insert(onConflict = OnConflictStrategy.IGNORE) suspend fun insert(row: LogRow): Long
    @Insert suspend fun insertSets(rows: List<LogSetRow>)

    @Query("DELETE FROM exercises WHERE id = :id") suspend fun deleteExercise(id: String)
    @Query("DELETE FROM programs WHERE id = :id") suspend fun deleteProgram(id: String)
    @Query("SELECT DISTINCT p.name FROM blocks b JOIN programs p ON p.id = b.programId WHERE b.exerciseId = :id ORDER BY p.name")
    suspend fun programsUsing(id: String): List<String>

    @Query("SELECT json FROM active_workout WHERE id = 0") suspend fun activeWorkout(): String?
    @Upsert suspend fun put(row: ActiveWorkoutRow)
    @Query("DELETE FROM active_workout") suspend fun clearActiveWorkout()
}

@Database(
    entities = [ExerciseRow::class, ProgramRow::class, BlockRow::class, LogRow::class, LogSetRow::class, ActiveWorkoutRow::class],
    version = 1
)
@TypeConverters(Converters::class)
abstract class PwoDatabase : RoomDatabase() {
    abstract fun dao(): StoreDao
}

class StoreError(text: Message) : UserError(text)

/** Everything the app reads and writes. Reads are flows, so screens follow every write. */
class Store(context: Context, private val media: MediaFiles) {
    private val db = Room.databaseBuilder(context, PwoDatabase::class.java, "pwo.db").build()
    private val dao = db.dao()

    val exercises: Flow<List<Exercise>> = dao.exercises().map { rows -> rows.map(ExerciseRow::toExercise) }
    val programs: Flow<List<Program>> = dao.programs().map { rows -> rows.map(ProgramWithBlocks::toProgram) }
    val logs: Flow<List<Log>> = dao.logs().map { rows -> rows.map(LogWithSets::toLog) }

    /** Creates or replaces an Exercise. An edit that changes only Media keeps `updatedAt`. */
    suspend fun save(exercise: Exercise) {
        val old = db.withTransaction { put(exercise) }
        // Only once the write has landed, so a failed save keeps the old file.
        old?.media?.takeIf { it != exercise.media }?.let(media::delete)
    }

    private suspend fun put(exercise: Exercise): Exercise? {
        exerciseProblem(exercise.name, exercise.icon)?.let { throw StoreError(it) }
        val all = exercises.first()
        if (all.any { it.id != exercise.id && it.name.equals(exercise.name, ignoreCase = true) }) {
            throw StoreError(Message(R.string.library_exists, exercise.name))
        }
        val old = all.find { it.id == exercise.id }
        val same = old != null && old.copy(media = null) == exercise.copy(media = null, updatedAt = old.updatedAt)
        dao.put((if (same) exercise.copy(updatedAt = old.updatedAt) else exercise).toRow())
        return old
    }

    /** Makes [entry] one of the user's Exercises, unless it already is one or shares a name with one. */
    suspend fun add(entry: CatalogueEntry, now: Long): Exercise = db.withTransaction {
        exercises.first().own(entry) ?: entry.toExercise(now).also { put(it) }
    }

    suspend fun save(program: Program) = db.withTransaction { put(program) }

    private suspend fun put(program: Program) {
        programProblem(program)?.let { throw StoreError(it) }
        dao.put(program.toRow())
        dao.clearBlocks(program.id)
        dao.insertBlocks(program.blocks.mapIndexed { i, block -> block.toRow(program.id, i) })
    }

    /** All of them or, when a Program still uses one, none. */
    suspend fun deleteExercises(ids: Set<String>) {
        val gone = db.withTransaction {
            val used = ids.flatMap { dao.programsUsing(it) }.distinct()
            if (used.isNotEmpty()) throw StoreError(Message(R.string.library_in_use, used.joinToString { "\"$it\"" }))
            exercises.first().filter { it.id in ids }.also { ids.forEach { id -> dao.deleteExercise(id) } }
        }
        gone.mapNotNull { it.media }.forEach(media::delete)
    }

    suspend fun deletePrograms(ids: Set<String>) = db.withTransaction { ids.forEach { dao.deleteProgram(it) } }

    /** Saves a shared Program, matching each Block's Exercise by id, then name, else creating it. */
    suspend fun importShared(shared: Program, catalogue: Catalogue, now: Long): String = db.withTransaction {
        val known = exercises.first().toMutableList()
        val blocks = shared.blocks.map { block ->
            val match = known.find { it.id == block.exerciseId }
                ?: known.find { it.name.equals(block.exerciseName, ignoreCase = true) }
                ?: catalogue[block.exerciseId]?.let { e -> known.own(e) ?: e.toExercise(now).copy(name = block.exerciseName ?: e.title).also { put(it); known += it } }
                ?: Exercise(newId(), block.exerciseName ?: throw StoreError(Message(R.string.library_code_unknown_exercise)), createdAt = now, updatedAt = now)
                    .also { put(it); known += it }
            block.copy(exerciseId = match.id, exerciseName = null)
        }
        newId().also { put(shared.copy(id = it, blocks = blocks, createdAt = now, updatedAt = now)) }
    }

    suspend fun backup(now: Long): String = db.withTransaction {
        writeBackup(exercises.first(), programs.first(), logs.first(), now)
    }

    /** All of a Backup or none of it. */
    suspend fun restore(contents: String): RestorePlan {
        val backup = readBackup(contents)
        return db.withTransaction {
            val plan = planRestore(backup, exercises.first(), programs.first(), logs.first().mapTo(HashSet()) { it.id })
            // Two renames can swap names, which the unique index would refuse halfway through.
            val local = exercises.first().associateBy { it.id }
            plan.exercises.filter { it.id in local }.forEach { dao.put(it.copy(name = it.id).toRow()) }
            plan.exercises.forEach { dao.put(it.toRow()) }
            plan.programs.forEach { put(it) }
            plan.logs.forEach { add(it) }
            plan
        }
    }

    suspend fun activeWorkout(): WorkoutState? = dao.activeWorkout()?.let { json.decodeFromString<WorkoutState>(it) }
    suspend fun saveActive(state: WorkoutState) = dao.put(ActiveWorkoutRow(json = json.encodeToString(WorkoutState.serializer(), state)))

    suspend fun discardActive() = dao.clearActiveWorkout()

    /** Writes the Log and clears the in-flight Workout together, so neither can be lost alone. */
    suspend fun finish(state: WorkoutState) = db.withTransaction {
        state.toLog()?.let { add(it) }
        dao.clearActiveWorkout()
    }

    private suspend fun add(log: Log) {
        // Logs are immutable: the same id again is the same Log.
        if (dao.insert(LogRow(log.id, log.programId, log.programName, log.startedAt, log.completedAt)) == -1L) return
        dao.insertSets(log.sets.mapIndexed { i, set -> LogSetRow(log.id, i, set) })
    }
}

private fun ExerciseRow.toExercise() =
    Exercise(id, name, category, icon, createdAt, updatedAt, mediaFile?.let { Media(it, mediaIsVideo) })

private fun Exercise.toRow() =
    ExerciseRow(id, name, category, icon, createdAt, updatedAt, media?.fileName, media?.isVideo ?: false)

private fun ProgramWithBlocks.toProgram() = Program(
    program.id, program.name, program.description,
    blocks.sortedBy { it.position }.map { Block(it.exerciseId, it.sets, it.targetReps, it.restBetweenSets, it.durationSeconds, it.note) },
    program.warmupSeconds?.let(::Warmup), program.restBetweenExercises, program.createdAt, program.updatedAt
)

private fun Program.toRow() =
    ProgramRow(id, name, description, initialWarmup?.seconds, defaultRestBetweenExercises, createdAt, updatedAt)

private fun Block.toRow(programId: String, position: Int) =
    BlockRow(programId, position, exerciseId, sets, targetReps, restBetweenSets, durationSeconds, note)

private fun LogWithSets.toLog() = Log(log.id, log.programId, log.programName, log.startedAt, log.completedAt,
    sets.sortedBy { it.position }.map { it.set })
