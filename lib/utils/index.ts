/**
 * Utility functions barrel export
 */

export { formatCategoryLabel, getCategoryColors } from './exerciseCategory'
export {
  estimateSessionMinutes,
  formatCount,
  formatDuration,
  formatTime,
  getFirstReps,
  getTotalReps,
  getTotalRest,
  mmssToSeconds
} from './format'
export {
  prioritizePrograms,
  type ProgramWithPriority,
  type RecentActivityEntry
} from './programPrioritization'
export { selectionColor } from './selection'
