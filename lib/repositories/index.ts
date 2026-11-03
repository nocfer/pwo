/**
 * The app-facing data contract.
 *
 * Features reach data only through these Repositories — never through a Driver
 * and never through SQL. That is what lets the storage engine change (ADR-0004)
 * and what lets any feature be tested against an in-memory LocalStore.
 *
 * `meta` is the LocalStore's own bookkeeping. `progress` only reads: it derives
 * aggregates from Logs and signals when `logs` does.
 */

import type { Driver } from '@/lib/db/driver'
import {
  createExercisesRepository,
  type ExercisesRepository
} from '@/lib/repositories/exercises'
import {
  createLogsRepository,
  type LogsRepository
} from '@/lib/repositories/logs'
import {
  createMetaRepository,
  type MetaRepository
} from '@/lib/repositories/meta'
import {
  createProgressRepository,
  type ProgressRepository
} from '@/lib/repositories/progress'
import {
  createProgramsRepository,
  type ProgramsRepository
} from '@/lib/repositories/programs'

export type Repositories = {
  exercises: ExercisesRepository
  logs: LogsRepository
  meta: MetaRepository
  programs: ProgramsRepository
  progress: ProgressRepository
}

export function createRepositories(driver: Driver): Repositories {
  const logs = createLogsRepository(driver)
  return {
    exercises: createExercisesRepository(driver),
    logs,
    meta: createMetaRepository(driver),
    programs: createProgramsRepository(driver),
    progress: createProgressRepository(driver, logs)
  }
}

export type {
  ExercisesRepository,
  LogsRepository,
  MetaRepository,
  ProgramsRepository,
  ProgressRepository
}
