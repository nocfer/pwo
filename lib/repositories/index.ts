/**
 * The app-facing data contract.
 *
 * Features reach data only through these Repositories — never through a Driver
 * and never through SQL. That is what lets the storage engine change (ADR-0004)
 * and what lets any feature be tested against an in-memory LocalStore.
 *
 * Programs and Logs arrive with the tickets that move them; `meta` is the
 * LocalStore's own bookkeeping.
 */

import type { Driver } from '@/lib/db/driver'
import {
  createExercisesRepository,
  type ExercisesRepository
} from '@/lib/repositories/exercises'
import {
  createMetaRepository,
  type MetaRepository
} from '@/lib/repositories/meta'

export type Repositories = {
  exercises: ExercisesRepository
  meta: MetaRepository
}

export function createRepositories(driver: Driver): Repositories {
  return {
    exercises: createExercisesRepository(driver),
    meta: createMetaRepository(driver)
  }
}

export type { ExercisesRepository, MetaRepository }
