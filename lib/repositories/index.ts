/**
 * The app-facing data contract.
 *
 * Features reach data only through these Repositories — never through a Driver
 * and never through SQL. That is what lets the storage engine change (ADR-0004)
 * and what lets any feature be tested against an in-memory LocalStore.
 *
 * `meta` is the LocalStore's own key/value store. `progress` only reads: it derives
 * aggregates from Logs and signals when `logs` does. `backup` writes across
 * Exercises, Programs and Logs, so it signals their readers too; so does `programs`
 * when importing a shared Program creates Exercises.
 */

import type { Driver } from '@/lib/db/driver'
import {
  createBackupRepository,
  type BackupRepository
} from '@/lib/repositories/backup'
import { createChangeSignal } from '@/lib/repositories/changes'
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
  backup: BackupRepository
  exercises: ExercisesRepository
  logs: LogsRepository
  meta: MetaRepository
  programs: ProgramsRepository
  progress: ProgressRepository
}

export function createRepositories(driver: Driver): Repositories {
  const changes = {
    exercises: createChangeSignal(),
    logs: createChangeSignal(),
    programs: createChangeSignal()
  }
  const exercises = createExercisesRepository(driver, changes.exercises)
  const logs = createLogsRepository(driver, changes.logs)
  const programs = createProgramsRepository(
    driver,
    changes.programs,
    changes.exercises
  )
  return {
    backup: createBackupRepository(
      driver,
      { exercises, logs, programs },
      changes
    ),
    exercises,
    logs,
    meta: createMetaRepository(driver),
    programs,
    progress: createProgressRepository(driver, logs)
  }
}

export type {
  BackupRepository,
  ExercisesRepository,
  LogsRepository,
  MetaRepository,
  ProgramsRepository,
  ProgressRepository
}
