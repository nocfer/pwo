/**
 * A Backup: every Exercise, Program and Log in the LocalStore as one versioned
 * JSON file. Restoring one is a union, written in a single transaction:
 *
 * - Records match by id. A Log already present is kept as is.
 * - An Exercise or Program on both sides keeps whichever was updated last,
 *   An Exercise whose newer name another local Exercise holds stays as it is.
 * - A backup Exercise with an unknown id but a local Exercise's name (in any
 *   case) merges into the local one, and restored Blocks and Sets point at it.
 *
 * A file that isn't wholly readable is refused before anything is written.
 * Bump BACKUP_VERSION when the format changes, and keep reading older ones.
 */

import type { Driver } from '@/lib/db/driver'
import type { ChangeSignal } from '@/lib/repositories/changes'
import type { ExercisesRepository } from '@/lib/repositories/exercises'
import type { LogsRepository } from '@/lib/repositories/logs'
import {
  insertBlocks,
  programValues,
  type ProgramsRepository
} from '@/lib/repositories/programs'
import { validateExercise, validateProgram } from '@/lib/validation'
import type { Exercise, Log, Program, ProgramBlock } from '@/types'

const FORMAT = 'pwo-backup'
const BACKUP_VERSION = 1

type BackupExercise = Omit<Exercise, 'source'>
type BackupProgram = Omit<Program, 'source'>

type BackupFile = {
  format: typeof FORMAT
  version: number
  createdAt: string
  exercises: BackupExercise[]
  programs: BackupProgram[]
  logs: Log[]
}

/** How many of each were added or replaced by a restore. */
export type RestoreResult = Record<'exercises' | 'programs' | 'logs', number>

const isNewer = (theirs: string, ours: string) =>
  Date.parse(theirs) > Date.parse(ours)

type Fields = Record<string, unknown>

const isFields = (x: unknown): x is Fields =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const isId = (x: unknown) => typeof x === 'string' && x !== ''
const isDate = (x: unknown) =>
  typeof x === 'string' && !Number.isNaN(Date.parse(x))
const isCount = (x: unknown) => Number.isInteger(x) && (x as number) >= 0
const isWeight = (x: unknown) =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0

const hasIdAndDates = (x: Fields, ...dates: string[]) =>
  isId(x.id) && dates.every(key => isDate(x[key]))

function exerciseProblem(e: Fields): string | undefined {
  if (!hasIdAndDates(e, 'createdAt', 'updatedAt')) return 'has no id or dates'
  return validateExercise({
    name: e.name,
    category: e.category,
    icon: e.icon
  } as Partial<Exercise>).errors[0]?.message
}

function programProblem(
  p: Fields,
  exerciseIds: Set<string>
): string | undefined {
  if (!hasIdAndDates(p, 'createdAt', 'updatedAt')) return 'has no id or dates'
  const { errors } = validateProgram(p)
  if (errors.length) return errors[0].message
  if ((p.blocks as ProgramBlock[]).some(b => !exerciseIds.has(b.exerciseId))) {
    return `("${p.name}") uses an Exercise missing from the backup`
  }
}

const isSet = (s: unknown) =>
  isFields(s) &&
  isId(s.exerciseId) &&
  typeof s.exerciseName === 'string' &&
  isDate(s.completedAt) &&
  (s.durationSeconds === undefined
    ? isWeight(s.weight) && isCount(s.reps)
    : isCount(s.durationSeconds) &&
      s.weight === undefined &&
      s.reps === undefined)

function logProblem(log: Fields): string | undefined {
  if (!hasIdAndDates(log, 'startedAt', 'completedAt'))
    return 'has no id or dates'
  if (
    typeof log.programId !== 'string' ||
    typeof log.programName !== 'string'
  ) {
    return 'has no Program'
  }
  if (!Array.isArray(log.sets) || !log.sets.length || !log.sets.every(isSet)) {
    return 'has a missing or unreadable Set'
  }
}

/** Throws, saying why, unless `contents` is a Backup this build can restore. */
function parseBackup(contents: string): BackupFile {
  let file: unknown
  try {
    file = JSON.parse(contents)
  } catch {
    throw new Error('This file is not a PWO backup: it is not valid JSON.')
  }
  if (!isFields(file) || file.format !== FORMAT) {
    throw new Error('This file is not a PWO backup.')
  }
  if (!Number.isInteger(file.version) || (file.version as number) < 1) {
    throw new Error('This backup is damaged: it has no format version.')
  }
  if ((file.version as number) > BACKUP_VERSION) {
    throw new Error(
      `This backup was made by a newer version of PWO (format ${file.version}; ` +
        `this app reads up to ${BACKUP_VERSION}). Update the app to restore it.`
    )
  }
  for (const list of ['exercises', 'programs', 'logs']) {
    if (!Array.isArray(file[list]) || !file[list].every(isFields)) {
      throw new Error(`This backup is damaged: its ${list} are missing.`)
    }
    const ids = (file[list] as Fields[]).map(x => x.id)
    if (new Set(ids).size !== ids.length) {
      throw new Error(`This backup is damaged: its ${list} repeat an id.`)
    }
  }
  const exercises = file.exercises as Fields[]
  const exerciseIds = new Set(exercises.map(e => e.id as string))
  const check = (
    kind: string,
    items: Fields[],
    problem: (x: Fields) => string | undefined
  ) =>
    items.forEach((item, i) => {
      const found = problem(item)
      if (found)
        throw new Error(`This backup is damaged: ${kind} ${i + 1} ${found}`)
    })
  check('Exercise', exercises, exerciseProblem)
  check('Program', file.programs as Fields[], p =>
    programProblem(p, exerciseIds)
  )
  check('Log', file.logs as Fields[], logProblem)
  return file as BackupFile
}

export function createBackupRepository(
  driver: Driver,
  repositories: {
    exercises: ExercisesRepository
    programs: ProgramsRepository
    logs: LogsRepository
  },
  changes: Record<'exercises' | 'programs' | 'logs', ChangeSignal>
) {
  return {
    async create(): Promise<string> {
      // ponytail: three reads, not one snapshot. Programs go first because an
      // Exercise a Program uses can't be deleted; a concurrent edit-then-delete
      // in between would still slip through. Read in one transaction if
      // Backups ever run alongside other writes.
      const programs = await repositories.programs.list()
      const exercises = await repositories.exercises.list()
      const logs = await repositories.logs.list()
      const file: BackupFile = {
        format: FORMAT,
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        exercises: exercises.map(({ source: _, ...exercise }) => exercise),
        programs: programs.map(({ source: _, ...program }) => program),
        logs
      }
      return JSON.stringify(file)
    },

    async restore(contents: string): Promise<RestoreResult> {
      const backup = parseBackup(contents)
      const restored = await driver.transaction(async tx => {
        const counts: RestoreResult = { exercises: 0, programs: 0, logs: 0 }
        const survivor = new Map<string, string>()

        const localUpdatedAt = new Map<string, string>()
        for (const e of backup.exercises) {
          const [local] = await tx.query<{ updated_at: string }>(
            'SELECT updated_at FROM exercises WHERE id = ?',
            [e.id]
          )
          if (local) localUpdatedAt.set(e.id, local.updated_at)
        }
        const namesakeOf = async (e: BackupExercise) =>
          (
            await tx.query<{ id: string }>(
              'SELECT id FROM exercises WHERE name = ? COLLATE NOCASE AND id IS NOT ?',
              [e.name, e.id]
            )
          )[0]?.id

        // Known ids first, so a rename frees its old name before names match.
        for (const e of backup.exercises.filter(e =>
          localUpdatedAt.has(e.id)
        )) {
          survivor.set(e.id, e.id)
          if (!isNewer(e.updatedAt, localUpdatedAt.get(e.id)!)) continue
          if (await namesakeOf(e)) continue
          await tx.exec(
            `UPDATE exercises SET name = ?, category = ?, icon = ?, updated_at = ?
             WHERE id = ?`,
            [e.name, e.category ?? null, e.icon ?? null, e.updatedAt, e.id]
          )
          counts.exercises++
        }
        for (const e of backup.exercises.filter(
          e => !localUpdatedAt.has(e.id)
        )) {
          const namesake = await namesakeOf(e)
          survivor.set(e.id, namesake ?? e.id)
          if (namesake) continue
          await tx.exec(
            `INSERT INTO exercises (id, name, category, icon, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              e.id,
              e.name,
              e.category ?? null,
              e.icon ?? null,
              e.createdAt,
              e.updatedAt
            ]
          )
          counts.exercises++
        }

        for (const p of backup.programs) {
          const [local] = await tx.query<{ updated_at: string }>(
            'SELECT updated_at FROM programs WHERE id = ?',
            [p.id]
          )
          if (local) {
            if (!isNewer(p.updatedAt, local.updated_at)) continue
            await tx.exec(
              `UPDATE programs SET name = ?, description = ?, initial_warmup_seconds = ?,
                 default_rest_seconds = ?, updated_at = ?
               WHERE id = ?`,
              [...programValues(p), p.updatedAt, p.id]
            )
            await tx.exec('DELETE FROM program_blocks WHERE program_id = ?', [
              p.id
            ])
          } else {
            await tx.exec(
              `INSERT INTO programs (id, name, description, initial_warmup_seconds,
                 default_rest_seconds, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [p.id, ...programValues(p), p.createdAt, p.updatedAt]
            )
          }
          await insertBlocks(
            tx,
            p.id,
            p.blocks.map(b => ({
              ...b,
              exerciseId: survivor.get(b.exerciseId)!
            }))
          )
          counts.programs++
        }

        for (const log of backup.logs) {
          const { rowsAffected } = await tx.exec(
            `INSERT INTO logs (id, program_id, program_name, started_at, completed_at)
             VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
            [
              log.id,
              log.programId,
              log.programName,
              log.startedAt,
              log.completedAt
            ]
          )
          if (!rowsAffected) continue
          for (const [position, set] of log.sets.entries()) {
            const hold = 'durationSeconds' in set
            await tx.exec(
              `INSERT INTO log_sets (log_id, position, exercise_id, exercise_name,
                 weight, reps, duration_seconds, completed_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                log.id,
                position,
                survivor.get(set.exerciseId) ?? set.exerciseId,
                set.exerciseName,
                hold ? null : set.weight,
                hold ? null : set.reps,
                hold ? set.durationSeconds : null,
                set.completedAt
              ]
            )
          }
          counts.logs++
        }
        return counts
      })
      if (restored.exercises) changes.exercises.notify()
      if (restored.programs) changes.programs.notify()
      if (restored.logs) changes.logs.notify()
      return restored
    }
  }
}

export type BackupRepository = ReturnType<typeof createBackupRepository>
