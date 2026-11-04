/**
 * Data hooks barrel export
 */

export { useDataActions } from './useDataActions'
export { useDisplayName } from './useDisplayName'
export {
  useExerciseMedia,
  useExerciseNames,
  useExercises
} from './useExercises'
export { usePrograms } from './usePrograms'
export {
  isPRRecent,
  useAllProgress,
  useConsistencyData,
  useExercisePRs,
  useExerciseProgression,
  useExercisesWithProgression,
  useProgramProgress,
  usePRs,
  usePRsBefore,
  useWeeklyStats,
  type AggregatedProgress,
  type ConsistencyData,
  type ConsistencyLevel,
  type DayData,
  type ExerciseProgressionData,
  type ProgramProgress,
  type ProgressionDataPoint,
  type ProgressionTrend,
  type WeekData
} from './useProgress'
