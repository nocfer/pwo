/**
 * Data hooks barrel export
 */

export { useAllProgress, type AggregatedProgress } from './useAllProgress'
export {
  getDayLabels,
  useConsistencyData,
  type ConsistencyData,
  type ConsistencyLevel,
  type DayData,
  type WeekData
} from './useConsistencyData'
export {
  useExerciseProgression,
  useExercisesWithProgression,
  type ExerciseProgressionData,
  type ProgressionDataPoint,
  type ProgressionTrend
} from './useExerciseProgression'
export { useExercises } from './useExercises'
export { useExerciseNames } from '@/context/DataContext'
export { useLiveProgress, type LiveProgress } from './useLiveProgress'
export {
  useProgramProgress,
  type ProgramProgressMetrics
} from './useProgramProgress'
export { usePrograms } from './usePrograms'
export { isPRRecent, useExercisePRs, usePRs, type PRsData } from './usePRs'
export { useWeeklyActivity } from './useWeeklyActivity'
export { useWeeklyStats } from './useWeeklyStats'
