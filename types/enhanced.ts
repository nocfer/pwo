/**
 * Validation results, and the Library list's search state.
 */

import type { ExerciseCategory } from './index'

// ============================================================================
// Validation Schema Types
// ============================================================================

export type ValidationResult = {
  isValid: boolean
  errors: ValidationError[]
}

export type ValidationError = {
  field: string
  message: string
  code: ValidationErrorCode
  severity: 'error' | 'warning' | 'info'
}

export enum ValidationErrorCode {
  REQUIRED_FIELD = 'REQUIRED_FIELD',
  INVALID_FORMAT = 'INVALID_FORMAT',
  INVALID_REFERENCE = 'INVALID_REFERENCE',
  INVALID_RANGE = 'INVALID_RANGE',
  INVALID_CATEGORY = 'INVALID_CATEGORY',
  INVALID_ICON = 'INVALID_ICON'
}

// ============================================================================
// Search and Filter Types
// ============================================================================

export type DataType = 'exercises' | 'programs'

export type SearchState = {
  query: string
  filters: {
    category?: ExerciseCategory[]
    difficulty?: string[]
    tags?: string[]
    dateRange?: DateRange
  }
  sortBy: 'name' | 'created' | 'updated' | 'usage'
  sortOrder: 'asc' | 'desc'
}

export type DateRange = {
  start: string // ISO date string
  end: string // ISO date string
}
