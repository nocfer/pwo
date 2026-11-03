/**
 * Training Program model
 */

export type ProgramSource = 'user' | 'pt'

export type ProgramExerciseBlock = {
  type: 'exercise'
  exerciseId: string
  /**
   * Optional rep target for the exercise.
   * Can be a single number (same reps for all sets) or an array (per-set targets).
   * If omitted, the step is self-guided (user does their reps).
   * @example targetReps: 12 // 12 reps for all sets
   * @example targetReps: [12, 10, 8] // 12 reps for set 1, 10 for set 2, 8 for set 3
   */
  targetReps?: number | number[]
  /**
   * Optional timed work (seconds). If set, the runner will start a timer.
   */
  durationSeconds?: number
  /**
   * Optional short note (e.g. form cue, load).
   */
  note?: string
  /**
   * Number of sets for this exercise block (defaults to 1).
   */
  sets?: number
  /**
   * Rest in seconds between consecutive sets (defaults to 60).
   * Can be a single number (same rest after every set) or a per-set array of
   * the (sets - 1) inter-set rests.
   * @example restBetweenSets: 90 // 90s after every set
   * @example restBetweenSets: [90, 60] // 90s after set 1, 60s after set 2
   */
  restBetweenSets?: number | number[]
}

export type ProgramBlock = ProgramExerciseBlock

export type ProgramSession = {
  index: number // 1-based
  name?: string
  blocks: ProgramBlock[]
}

export type Program = {
  id: string
  name: string
  description?: string
  blocks: ProgramBlock[]
  createdAt: string // ISO
  updatedAt: string // ISO
  source: ProgramSource
  /**
   * Optional initial warmup configuration for the program.
   * When configured, displays as a distinct warmup block at the start.
   */
  initialWarmup?: {
    seconds: number
  }
  /**
   * Default rest duration in seconds between different exercises.
   * Applied when transitioning between exercises unless overridden.
   * Absent when the rest between exercises is off.
   */
  defaultRestBetweenExercises?: number
}
