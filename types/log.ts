/**
 * Log model: the immutable record of a completed Session. A snapshot, not a
 * pointer — it copies the Program's and each Exercise's name as they were, so
 * editing or deleting either later changes nothing here.
 */

type LogSetBase = {
  exerciseId: string
  exerciseName: string
  /** ISO datetime the Set was confirmed. */
  completedAt: string
}

/** Reps against a weight (lb; 0 is bodyweight), or a hold of `durationSeconds`. */
export type LogSet = LogSetBase &
  ({ weight: number; reps: number } | { durationSeconds: number })

export type Log = {
  /** The in-flight Session's id, so recording the same Session twice is a no-op. */
  id: string
  programId: string
  programName: string
  /** ISO datetimes. */
  startedAt: string
  completedAt: string
  /** In the order they were performed within each Exercise, Exercises in Session order. */
  sets: LogSet[]
}
