/**
 * The app-facing data contract.
 *
 * Features reach data only through these Repositories — never through a Driver
 * and never through SQL. That is what lets the storage engine change (ADR-0004)
 * and what lets any feature be tested against an in-memory LocalStore.
 *
 * Logs arrive with the ticket that moves them; `meta` is the LocalStore's own
 * bookkeeping.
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
import {
  createProgramsRepository,
  type ProgramsRepository
} from '@/lib/repositories/programs'

export type Repositories = {
  exercises: ExercisesRepository
  meta: MetaRepository
  programs: ProgramsRepository
}

export function createRepositories(driver: Driver): Repositories {
  return {
    exercises: createExercisesRepository(driver),
    meta: createMetaRepository(driver),
    programs: createProgramsRepository(driver)
  }
}

export type { ExercisesRepository, MetaRepository, ProgramsRepository }
