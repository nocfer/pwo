/**
 * Centralized type exports
 */

// Storage types
export type {
  EventRecord,
  SessionState,
  StepCompletionAttempt,
  StepCompletionRecord,
  StepCompletionState,
  StepStatus
} from './storage'

// Session types
export type { AccumulatedSet, SessionPhase } from './session'

// Exercise types
export type { Exercise, ExerciseCategory, ExerciseSource } from './exercise'

// Program types
export type {
  Program,
  ProgramBlock,
  ProgramExerciseBlock,
  ProgramSession,
  ProgramSource
} from './program'

// Progress types
export type {
  ExerciseProgress,
  PRHistory,
  PersonalRecord,
  PersonalRecordType,
  ProgramProgress,
  SetRecord,
  WeeklyStats,
  WorkoutProgress
} from './progress'

// Workout execution types (v1.2 state machine)
export type {
  ExerciseSetState,
  ExerciseState,
  RestTimerState,
  SetStatus,
  WorkoutAction,
  WorkoutState
} from './workout'

// Enhanced types
export type {
  ConflictResolution,
  DataType,
  DateRange,
  EnhancedDataActions,
  EnhancedDataState,
  EnhancedExercise,
  ImportData,
  ImportError,
  ImportErrorCode,
  ImportResult,
  ImportedItem,
  PendingMutation,
  SearchState,
  SkippedItem,
  SyncState,
  ValidationError,
  ValidationErrorCode,
  ValidationResult
} from './enhanced'
