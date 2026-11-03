/**
 * Exercises, stored in the LocalStore. The Repository mints each Exercise's
 * id (a UUID), guards its invariants (valid input, unique name) and signals
 * readers after every write.
 */

import type { Driver, DriverHandle } from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'
import { validateExercise } from '@/lib/validation'
import type { Exercise } from '@/types'
import { uuid } from 'expo-modules-core'

export type ExerciseInput = Pick<Exercise, 'name' | 'category' | 'icon'>

type ExerciseRow = {
  id: string
  name: string
  category: string | null
  icon: string | null
  created_at: string
  updated_at: string
}

function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    category: (row.category ?? undefined) as Exercise['category'],
    icon: row.icon ?? undefined,
    source: 'user',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

/** Throws unless `input` may be stored under `id` (absent for a new Exercise). */
async function assertStorable(
  tx: DriverHandle,
  input: ExerciseInput,
  id: string | null
): Promise<void> {
  const { isValid, errors } = validateExercise(input)
  if (!isValid) {
    throw new Error(
      `Validation failed: ${errors.map(e => e.message).join('; ')}`
    )
  }
  const [clash] = await tx.query(
    'SELECT 1 FROM exercises WHERE name = ? COLLATE NOCASE AND id IS NOT ?',
    [input.name, id]
  )
  if (clash) throw new Error(`Name "${input.name}" is already in use`)
}

export function createExercisesRepository(driver: Driver) {
  const changes = createChangeSignal()

  return {
    subscribe: changes.subscribe,

    async list(): Promise<Exercise[]> {
      const rows = await driver.query<ExerciseRow>(
        'SELECT * FROM exercises ORDER BY name COLLATE NOCASE'
      )
      return rows.map(toExercise)
    },

    async create(input: ExerciseInput): Promise<Exercise> {
      const now = new Date().toISOString()
      const row = await driver.transaction(async tx => {
        await assertStorable(tx, input, null)
        const [inserted] = await tx.query<ExerciseRow>(
          `INSERT INTO exercises (id, name, category, icon, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
          [
            uuid.v4(),
            input.name,
            input.category ?? null,
            input.icon ?? null,
            now,
            now
          ]
        )
        return inserted
      })
      changes.notify()
      return toExercise(row)
    },

    async update(id: string, input: ExerciseInput): Promise<Exercise> {
      const row = await driver.transaction(async tx => {
        await assertStorable(tx, input, id)
        const [updated] = await tx.query<ExerciseRow>(
          `UPDATE exercises SET name = ?, category = ?, icon = ?, updated_at = ?
           WHERE id = ? RETURNING *`,
          [
            input.name,
            input.category ?? null,
            input.icon ?? null,
            new Date().toISOString(),
            id
          ]
        )
        return updated
      })
      if (!row) throw new Error(`Exercise ${id} not found`)
      changes.notify()
      return toExercise(row)
    },

    async remove(ids: readonly string[]): Promise<void> {
      if (!ids.length) return
      await driver.exec(
        `DELETE FROM exercises WHERE id IN (${ids.map(() => '?').join(', ')})`,
        ids
      )
      changes.notify()
    }
  }
}

export type ExercisesRepository = ReturnType<typeof createExercisesRepository>
