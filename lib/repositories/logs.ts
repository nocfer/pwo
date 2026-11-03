/**
 * Logs, stored in the LocalStore: one `logs` row per completed Session and its
 * Sets as ordered `log_sets` rows. Append-only: nothing here edits or deletes
 * a Log. Logs copy Program and Exercise names rather than referencing them, so
 * they outlive edits and deletes of either.
 */

import { placeholders, type Driver, type DriverHandle } from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'
import type { Log, LogSet } from '@/types'

type LogRow = {
  id: string
  program_id: string
  program_name: string
  started_at: string
  completed_at: string
}

type SetRow = {
  log_id: string
  position: number
  exercise_id: string
  exercise_name: string
  weight: number | null
  reps: number | null
  duration_seconds: number | null
  completed_at: string
}

function toSet(row: SetRow): LogSet {
  const base = {
    exerciseId: row.exercise_id,
    exerciseName: row.exercise_name,
    completedAt: row.completed_at
  }
  return row.duration_seconds !== null
    ? { ...base, durationSeconds: row.duration_seconds }
    : { ...base, weight: row.weight ?? 0, reps: row.reps ?? 0 }
}

function toLog(row: LogRow, sets: LogSet[]): Log {
  return {
    id: row.id,
    programId: row.program_id,
    programName: row.program_name,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    sets
  }
}

/** Inserts `log` and its Sets unless its id is stored; true if it was new. */
export async function insertLog(tx: DriverHandle, log: Log): Promise<boolean> {
  const { rowsAffected } = await tx.exec(
    `INSERT INTO logs (id, program_id, program_name, started_at, completed_at)
     VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    [log.id, log.programId, log.programName, log.startedAt, log.completedAt]
  )
  if (!rowsAffected) return false
  for (const [position, set] of log.sets.entries()) {
    const hold = 'durationSeconds' in set
    await tx.exec(
      `INSERT INTO log_sets (log_id, position, exercise_id, exercise_name,
         weight, reps, duration_seconds, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        position,
        set.exerciseId,
        set.exerciseName,
        hold ? null : set.weight,
        hold ? null : set.reps,
        hold ? set.durationSeconds : null,
        set.completedAt
      ]
    )
  }
  return true
}

/** ISO datetimes; `from` inclusive, `to` exclusive, either open-ended. */
export type LogRange = { from?: string; to?: string }

export function createLogsRepository(
  driver: Driver,
  changes = createChangeSignal()
) {
  return {
    subscribe: changes.subscribe,

    /** Logs completed within `range`, newest first. */
    async list({ from, to }: LogRange = {}): Promise<Log[]> {
      const logs = await driver.query<LogRow>(
        `SELECT * FROM logs
         WHERE completed_at >= COALESCE(?, '') AND (? IS NULL OR completed_at < ?)
         ORDER BY completed_at DESC, id`,
        [from ?? null, to ?? null, to ?? null]
      )
      if (!logs.length) return []
      const sets = await driver.query<SetRow>(
        `SELECT * FROM log_sets
         WHERE log_id IN (${placeholders(logs)})
         ORDER BY log_id, position`,
        logs.map(log => log.id)
      )
      const byLog = new Map<string, LogSet[]>()
      for (const row of sets) {
        byLog.set(row.log_id, [...(byLog.get(row.log_id) ?? []), toSet(row)])
      }
      return logs.map(row => toLog(row, byLog.get(row.id) ?? []))
    },

    /**
     * Records a completed Session. Idempotent by `log.id`: appending a Log that
     * is already stored changes nothing, so a retried completion can't
     * duplicate it.
     */
    async append(log: Log): Promise<void> {
      const inserted = await driver.transaction(async tx => {
        if (!log.sets.length) throw new Error('A Log needs at least one Set')
        return insertLog(tx, log)
      })
      if (inserted) changes.notify()
    }
  }
}

export type LogsRepository = ReturnType<typeof createLogsRepository>
