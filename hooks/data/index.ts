/**
 * Data hooks barrel export
 */

export { useDisplayName } from './useDisplayName'
export { useExercises } from './useExercises'
export { useExerciseNames } from '@/context/DataContext'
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
