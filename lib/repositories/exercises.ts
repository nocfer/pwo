/**
 * Exercises, stored in the LocalStore. The Repository mints each Exercise's
 * id (a UUID), guards its invariants (valid input, unique name, never deleted
 * while a Program uses it) and signals readers after every write.
 */

import { placeholders, type Driver, type DriverHandle } from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'
import { validateExercise, validateExerciseMedia } from '@/lib/validation'
import type { ValidationResult } from '@/types/enhanced'
import type { Exercise, ExerciseMedia } from '@/types'
import { uuid } from 'expo-modules-core'

export type ExerciseInput = Pick<Exercise, 'name' | 'category' | 'icon'>

/** A new Exercise: its fields and, optionally, its Media. */
export type NewExercise = ExerciseInput & Pick<Exercise, 'media'>

type ExerciseRow = {
  id: string
  name: string
  category: string | null
  icon: string | null
  media_kind: ExerciseMedia['kind'] | null
  media_file: string | null
  media_duration_seconds: number | null
  created_at: string
  updated_at: string
}

function toMedia(row: ExerciseRow): ExerciseMedia | undefined {
  if (!row.media_kind || !row.media_file) return undefined
  return {
    kind: row.media_kind,
    fileName: row.media_file,
    durationSeconds: row.media_duration_seconds ?? undefined
  }
}

function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    category: (row.category ?? undefined) as Exercise['category'],
    icon: row.icon ?? undefined,
    media: toMedia(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export async function insertExercise(
  tx: DriverHandle,
  e: Exercise
): Promise<ExerciseRow> {
  const [row] = await tx.query<ExerciseRow>(
    `INSERT INTO exercises (id, name, category, icon, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
    [e.id, e.name, e.category ?? null, e.icon ?? null, e.createdAt, e.updatedAt]
  )
  return row
}

export async function updateExercise(
  tx: DriverHandle,
  id: string,
  e: ExerciseInput & Pick<Exercise, 'updatedAt'>
): Promise<ExerciseRow | undefined> {
  const [row] = await tx.query<ExerciseRow>(
    `UPDATE exercises SET name = ?, category = ?, icon = ?, updated_at = ?
     WHERE id = ? RETURNING *`,
    [e.name, e.category ?? null, e.icon ?? null, e.updatedAt, id]
  )
  return row
}

async function exerciseById(
  tx: DriverHandle,
  id: string
): Promise<ExerciseRow | undefined> {
  const [row] = await tx.query<ExerciseRow>(
    'SELECT * FROM exercises WHERE id = ?',
    [id]
  )
  return row
}

async function writeMedia(
  tx: DriverHandle,
  id: string,
  media: ExerciseMedia | null
): Promise<void> {
  await tx.exec(
    `UPDATE exercises
     SET media_kind = ?, media_file = ?, media_duration_seconds = ?
     WHERE id = ?`,
    [
      media?.kind ?? null,
      media?.fileName ?? null,
      media?.durationSeconds ?? null,
      id
    ]
  )
}

function assertValid({ isValid, errors }: ValidationResult): void {
  if (!isValid) {
    throw new Error(
      `Validation failed: ${errors.map(e => e.message).join('; ')}`
    )
  }
}

export async function exerciseExists(
  tx: DriverHandle,
  id: string
): Promise<boolean> {
  const [row] = await tx.query('SELECT 1 FROM exercises WHERE id = ?', [id])
  return Boolean(row)
}

/**
 * The id of the Exercise other than `exceptId` holding `name` in any case,
 * matching the unique index on `exercises.name`.
 */
export async function exerciseNamed(
  tx: DriverHandle,
  name: string,
  exceptId: string | null = null
): Promise<string | undefined> {
  const [row] = await tx.query<{ id: string }>(
    'SELECT id FROM exercises WHERE name = ? COLLATE NOCASE AND id IS NOT ?',
    [name, exceptId]
  )
  return row?.id
}

/** Throws unless `input` may be stored under `id` (absent for a new Exercise). */
async function assertStorable(
  tx: DriverHandle,
  input: NewExercise,
  id: string | null
): Promise<void> {
  assertValid(validateExercise(input))
  if (await exerciseNamed(tx, input.name, id)) {
    throw new Error(`Name "${input.name}" is already in use`)
  }
}

/** Validates and stores a new Exercise, with its Media if given, under a fresh id. */
export async function createExercise(
  tx: DriverHandle,
  { media, ...input }: NewExercise
): Promise<ExerciseRow> {
  await assertStorable(tx, { ...input, media }, null)
  const now = new Date().toISOString()
  const row = await insertExercise(tx, {
    ...input,
    id: uuid.v4(),
    createdAt: now,
    updatedAt: now
  })
  if (!media) return row
  await writeMedia(tx, row.id, media)
  return (await exerciseById(tx, row.id))!
}

/**
 * Why removing `ids` would be refused, or null: `Squat is used by "Leg Day",
 * "Full Body"; Plank is used by "Core"`
 */
async function removalRefusal(
  handle: DriverHandle,
  ids: readonly string[]
): Promise<string | null> {
  if (!ids.length) return null
  const uses = await handle.query<{ exercise: string; program: string }>(
    `SELECT DISTINCT e.name AS exercise, p.name AS program
     FROM program_blocks b
     JOIN exercises e ON e.id = b.exercise_id
     JOIN programs p ON p.id = b.program_id
     WHERE b.exercise_id IN (${placeholders(ids)})
     ORDER BY e.name COLLATE NOCASE, p.name COLLATE NOCASE`,
    ids
  )
  if (!uses.length) return null
  const byExercise = new Map<string, string[]>()
  for (const { exercise, program } of uses) {
    byExercise.set(exercise, [
      ...(byExercise.get(exercise) ?? []),
      `"${program}"`
    ])
  }
  return [...byExercise]
    .map(([exercise, programs]) => `${exercise} is used by ${programs.join(', ')}`)
    .join('; ')
}

export function createExercisesRepository(
  driver: Driver,
  changes = createChangeSignal()
) {
  return {
    subscribe: changes.subscribe,

    async list(): Promise<Exercise[]> {
      const rows = await driver.query<ExerciseRow>(
        'SELECT * FROM exercises ORDER BY name COLLATE NOCASE'
      )
      return rows.map(toExercise)
    },

    async create(
      input: NewExercise
    ): Promise<Exercise> {
      const row = await driver.transaction(tx => createExercise(tx, input))
      changes.notify()
      return toExercise(row)
    },

    /** An update that changes nothing keeps `updatedAt`, so a Backup's newer edit still wins. */
    async update(id: string, input: ExerciseInput): Promise<Exercise> {
      const row = await driver.transaction(async tx => {
        await assertStorable(tx, input, id)
        const current = await exerciseById(tx, id)
        if (
          current &&
          current.name === input.name &&
          current.category === (input.category ?? null) &&
          current.icon === (input.icon ?? null)
        ) {
          return current
        }
        return updateExercise(tx, id, {
          ...input,
          updatedAt: new Date().toISOString()
        })
      })
      if (!row) throw new Error(`Exercise ${id} not found`)
      changes.notify()
      return toExercise(row)
    },

    /**
     * Sets or (with null) clears an Exercise's Media, answering with the Media
     * it replaced so the caller can delete that file once this has committed.
     * Leaves `updatedAt` alone: it arbitrates only what a Backup carries.
     */
    async setMedia(
      id: string,
      media: ExerciseMedia | null
    ): Promise<ExerciseMedia | undefined> {
      if (media) assertValid(validateExerciseMedia(media))
      const previous = await driver.transaction(async tx => {
        const row = await exerciseById(tx, id)
        if (!row) throw new Error(`Exercise ${id} not found`)
        await writeMedia(tx, id, media)
        return toMedia(row)
      })
      changes.notify()
      return previous
    },

    removalRefusal: (ids: readonly string[]) => removalRefusal(driver, ids),

    /**
     * Refuses, naming the Programs, while any Program uses one of `ids`.
     * Answers with the removed Exercises' Media, so the caller can delete
     * those files once this has committed.
     */
    async remove(ids: readonly string[]): Promise<ExerciseMedia[]> {
      if (!ids.length) return []
      const removed = await driver.transaction(async tx => {
        const refusal = await removalRefusal(tx, ids)
        if (refusal) throw new Error(refusal)
        return tx.query<ExerciseRow>(
          `DELETE FROM exercises WHERE id IN (${placeholders(ids)}) RETURNING *`,
          ids
        )
      })
      changes.notify()
      return removed.flatMap(row => toMedia(row) ?? [])
    }
  }
}

export type ExercisesRepository = ReturnType<typeof createExercisesRepository>
