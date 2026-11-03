/**
 * Progress types. Every value is derived from Logs (see
 * `lib/repositories/progress.ts`); nothing here is stored.
 */

/** What a PR is a best of. `max_duration` is the longest timed hold. */
export type PersonalRecordType =
  | 'max_weight'
  | 'estimated_1rm'
  | 'max_volume'
  | 'max_reps'
  | 'max_duration'

/** The current best of one kind for one Exercise, and when it was first reached. */
export type PersonalRecord = {
  id: string
  exerciseId: string
  exerciseName: string // as last logged, so it outlives the Exercise
  type: PersonalRecordType
  value: number
  achievedAt: string // ISO datetime of the Set
  details?: { weight: number; reps: number } // the rep Set that set it
}

/** One local Monday-to-Sunday week. */
export type WeeklyStats = {
  weekStart: string // YYYY-MM-DD (Monday)
  weekEnd: string // YYYY-MM-DD (Sunday)
  workoutsCompleted: number
  totalTimeSeconds: number
  totalVolume: number // Σ weight × reps over rep Sets
  totalReps: number
}
