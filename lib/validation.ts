/**
 * Validation for exercises and programs. Plain checks — each validator pushes
 * errors in field order and returns a ValidationResult.
 */

import type { ExerciseCategory } from '@/types'
import type {
  EnhancedExercise,
  EnhancedProgram,
  ValidationError,
  ValidationResult
} from '@/types/enhanced'
import { ValidationErrorCode } from '@/types/enhanced'

export const VALID_EXERCISE_CATEGORIES: ExerciseCategory[] = [
  'strength',
  'cardio',
  'flexibility',
  'skill'
]

const VALID_DIFFICULTIES: readonly string[] = [
  'beginner',
  'intermediate',
  'advanced'
]

// Common Ionicons that are suitable for exercises
export const VALID_EXERCISE_ICONS = [
  'barbell',
  'fitness',
  'walk',
  'bicycle',
  'body',
  'heart',
  'timer',
  'flash',
  'trending-up',
  'medal',
  'trophy',
  'star',
  'checkmark-circle',
  'play-circle',
  'pause-circle',
  'stop-circle'
]

const EXERCISE_NAME_PATTERN = /^[a-zA-Z0-9\s\-_()]+$/
const PROGRAM_NAME_PATTERN = /^[a-zA-Z0-9\s\-_().,!?'&:]+$/

function err(
  field: string,
  message: string,
  code: ValidationErrorCode = ValidationErrorCode.INVALID_FORMAT
): ValidationError {
  return { field, message, code, severity: 'error' }
}

function result(errors: ValidationError[]): ValidationResult {
  return { isValid: errors.length === 0, errors }
}

function checkName(name: unknown, pattern: RegExp, errors: ValidationError[]) {
  if (name === undefined || name === null || name === '') {
    errors.push(
      err('name', 'name is required', ValidationErrorCode.REQUIRED_FIELD)
    )
    return
  }
  if (typeof name !== 'string') return
  if (name.length > 100) {
    errors.push(err('name', 'name must be no more than 100 characters'))
  }
  if (!pattern.test(name)) errors.push(err('name', 'name format is invalid'))
}

function checkMaxLength(
  value: unknown,
  field: string,
  max: number,
  errors: ValidationError[]
) {
  if (typeof value === 'string' && value.length > max) {
    errors.push(err(field, `${field} must be no more than ${max} characters`))
  }
}

const isBlankOrNotString = (x: unknown) =>
  typeof x !== 'string' || x.trim().length === 0

export function validateExercise(
  exercise: Partial<EnhancedExercise>
): ValidationResult {
  const errors: ValidationError[] = []
  checkName(exercise.name, EXERCISE_NAME_PATTERN, errors)

  const category: unknown = exercise.category
  if (category !== undefined && category !== null) {
    if (typeof category === 'string' && category.trim() === '') {
      errors.push(
        err(
          'category',
          'Category cannot be empty',
          ValidationErrorCode.INVALID_CATEGORY
        )
      )
    } else if (
      !VALID_EXERCISE_CATEGORIES.includes(category as ExerciseCategory)
    ) {
      errors.push(
        err(
          'category',
          `Category must be one of: ${VALID_EXERCISE_CATEGORIES.join(', ')}`,
          ValidationErrorCode.INVALID_CATEGORY
        )
      )
    }
  }

  if (exercise.icon && !VALID_EXERCISE_ICONS.includes(exercise.icon)) {
    errors.push(
      err(
        'icon',
        'Icon must be one of the predefined icons',
        ValidationErrorCode.INVALID_ICON
      )
    )
  }

  checkMaxLength(exercise.description, 'description', 500, errors)
  checkMaxLength(exercise.instructions, 'instructions', 1000, errors)

  if (
    exercise.difficulty &&
    !VALID_DIFFICULTIES.includes(exercise.difficulty)
  ) {
    errors.push(
      err(
        'difficulty',
        `Difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}`
      )
    )
  }

  const lists = [
    ['muscleGroups', 'All muscle groups must be non-empty strings'],
    ['equipment', 'All equipment items must be non-empty strings'],
    ['tags', 'All tags must be non-empty strings']
  ] as const
  for (const [field, message] of lists) {
    const list: unknown = exercise[field]
    if (Array.isArray(list) && list.some(isBlankOrNotString)) {
      errors.push(err(field, message))
    }
  }

  const usageCount: unknown = exercise.usageCount
  if (
    usageCount !== undefined &&
    usageCount !== null &&
    (typeof usageCount !== 'number' || usageCount < 0)
  ) {
    errors.push(
      err(
        'usageCount',
        'Usage count must be a non-negative number',
        ValidationErrorCode.INVALID_RANGE
      )
    )
  }

  return result(errors)
}

const isPositive = (n: unknown) => Number.isFinite(n) && (n as number) > 0
const isNonNegative = (n: unknown) => Number.isFinite(n) && (n as number) >= 0

/** A number, or a non-empty per-set array, where every value passes `ok`. */
const isScalarOrSetArray = (v: unknown, ok: (n: unknown) => boolean) =>
  Array.isArray(v) ? v.length > 0 && v.every(ok) : ok(v)

function validateProgramBlock(block: any, path: string): ValidationError[] {
  if (!block || typeof block !== 'object') {
    return [err(path, 'Block must be an object')]
  }

  const errors: ValidationError[] = []
  if (!['warmup', 'exercise', 'rest'].includes(block.type)) {
    errors.push(
      err(`${path}.type`, 'Block type must be warmup, exercise, or rest')
    )
  }

  if (block.type === 'warmup' || block.type === 'rest') {
    if (typeof block.seconds !== 'number' || block.seconds <= 0) {
      errors.push(
        err(
          `${path}.seconds`,
          'Warmup and rest blocks must have positive seconds',
          ValidationErrorCode.INVALID_RANGE
        )
      )
    }
    return errors
  }

  if (block.type !== 'exercise') return errors

  if (isBlankOrNotString(block.exerciseId)) {
    errors.push(
      err(
        `${path}.exerciseId`,
        'Exercise blocks must have a valid exerciseId',
        ValidationErrorCode.INVALID_REFERENCE
      )
    )
  }

  const present = (v: unknown) => v !== undefined && v !== null

  if (
    present(block.targetReps) &&
    !isScalarOrSetArray(block.targetReps, isPositive)
  ) {
    errors.push(
      err(
        `${path}.targetReps`,
        'Target reps must be a positive number (or per-set array of positive numbers)',
        ValidationErrorCode.INVALID_RANGE
      )
    )
  }

  if (
    present(block.durationSeconds) &&
    (typeof block.durationSeconds !== 'number' || block.durationSeconds <= 0)
  ) {
    errors.push(
      err(
        `${path}.durationSeconds`,
        'Duration seconds must be a positive number',
        ValidationErrorCode.INVALID_RANGE
      )
    )
  }

  if (
    present(block.sets) &&
    (typeof block.sets !== 'number' ||
      block.sets < 1 ||
      !Number.isInteger(block.sets))
  ) {
    errors.push(
      err(
        `${path}.sets`,
        'Sets must be at least 1',
        ValidationErrorCode.INVALID_RANGE
      )
    )
  }

  if (
    present(block.restBetweenSets) &&
    !isScalarOrSetArray(block.restBetweenSets, isNonNegative)
  ) {
    errors.push(
      err(
        `${path}.restBetweenSets`,
        'Rest duration must be 0 or greater (or a per-set array of non-negative numbers)',
        ValidationErrorCode.INVALID_RANGE
      )
    )
  }

  return errors
}

export function validateProgram(
  program: Partial<EnhancedProgram>
): ValidationResult {
  const errors: ValidationError[] = []
  checkName(program.name, PROGRAM_NAME_PATTERN, errors)
  checkMaxLength(program.description, 'description', 1000, errors)

  // Challenges don't need blocks (they're generated from challengeConfig)
  if (program.challengeConfig) return result(errors)

  if (!Array.isArray(program.blocks)) {
    errors.push(
      err(
        'blocks',
        'Program must have blocks array',
        ValidationErrorCode.REQUIRED_FIELD
      )
    )
    return result(errors)
  }

  if (program.blocks.length === 0) {
    errors.push(
      err('blocks', 'Non-challenge programs must have at least one block')
    )
  }
  program.blocks.forEach((block, i) => {
    errors.push(...validateProgramBlock(block, `blocks[${i}]`))
  })

  return result(errors)
}

/**
 * Checks if a name is unique within a collection
 */
export function validateUniqueName<T extends { name: string; id: string }>(
  name: string,
  currentId: string | undefined,
  collection: T[]
): ValidationResult {
  const duplicate = collection.some(
    item =>
      item.name.toLowerCase() === name.toLowerCase() && item.id !== currentId
  )
  return result(
    duplicate
      ? [
          err(
            'name',
            `Name "${name}" is already in use`,
            ValidationErrorCode.DUPLICATE_NAME
          )
        ]
      : []
  )
}

/**
 * Validates that a source allows modification
 */
export function validateModificationPermissions(
  source: 'builtin' | 'user' | 'pt',
  operation: 'edit' | 'delete'
): ValidationResult {
  return result(
    source === 'builtin'
      ? [
          err(
            'source',
            `Built-in items cannot be ${operation}ed`,
            ValidationErrorCode.INSUFFICIENT_PERMISSIONS
          )
        ]
      : []
  )
}
