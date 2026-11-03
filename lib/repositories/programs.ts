/**
 * Programs, stored in the LocalStore: one `programs` row each, and its Blocks
 * as ordered `program_blocks` rows. A Block's Exercise is a foreign key, so the
 * store itself refuses a Block naming a missing Exercise and refuses to delete
 * an Exercise a Program still uses.
 */

import {
  placeholders,
  type Driver,
  type DriverHandle,
  type SqlValue
} from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'
import { createExercise, exerciseNamed } from '@/lib/repositories/exercises'
import { validateProgram } from '@/lib/validation'
import type { Program, ProgramBlock } from '@/types'
import { uuid } from 'expo-modules-core'

export type ProgramInput = Pick<
  Program,
  | 'name'
  | 'description'
  | 'blocks'
  | 'initialWarmup'
  | 'defaultRestBetweenExercises'
>

/** A Program shared from another device: each Block may carry its Exercise's name. */
export type SharedBlock = ProgramBlock & { exerciseName?: string }
export type ShareableProgramData = Omit<ProgramInput, 'blocks'> & {
  blocks: SharedBlock[]
}

type ProgramRow = {
  id: string
  name: string
  description: string | null
  initial_warmup_seconds: number | null
  default_rest_seconds: number | null
  created_at: string
  updated_at: string
}

/** `target_reps` and `rest_between_sets` hold JSON: a number or a per-set array. */
type BlockRow = {
  program_id: string
  position: number
  exercise_id: string
  sets: number | null
  target_reps: string | null
  rest_between_sets: string | null
  duration_seconds: number | null
  note: string | null
}

function toBlock(row: BlockRow): ProgramBlock {
  const block: ProgramBlock = { type: 'exercise', exerciseId: row.exercise_id }
  if (row.sets !== null) block.sets = row.sets
  if (row.target_reps !== null) block.targetReps = JSON.parse(row.target_reps)
  if (row.rest_between_sets !== null)
    block.restBetweenSets = JSON.parse(row.rest_between_sets)
  if (row.duration_seconds !== null)
    block.durationSeconds = row.duration_seconds
  if (row.note !== null) block.note = row.note
  return block
}

function toProgram(row: ProgramRow, blocks: BlockRow[]): Program {
  const program: Program = {
    id: row.id,
    name: row.name,
    blocks: blocks.map(toBlock),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
  if (row.description !== null) program.description = row.description
  if (row.initial_warmup_seconds !== null)
    program.initialWarmup = { seconds: row.initial_warmup_seconds }
  if (row.default_rest_seconds !== null)
    program.defaultRestBetweenExercises = row.default_rest_seconds
  return program
}

const json = (value: unknown): string | null =>
  value === undefined ? null : JSON.stringify(value)

function programValues(input: ProgramInput): SqlValue[] {
  return [
    input.name,
    input.description ?? null,
    input.initialWarmup?.seconds ?? null,
    input.defaultRestBetweenExercises ?? null
  ]
}

function assertValid(input: ProgramInput): void {
  const { isValid, errors } = validateProgram(input)
  if (!isValid) {
    throw new Error(
      `Validation failed: ${errors.map(e => e.message).join('; ')}`
    )
  }
}

async function insertBlocks(
  tx: DriverHandle,
  programId: string,
  blocks: readonly ProgramBlock[]
): Promise<BlockRow[]> {
  const rows: BlockRow[] = []
  for (const [position, block] of blocks.entries()) {
    const [row] = await tx.query<BlockRow>(
      `INSERT INTO program_blocks (program_id, position, exercise_id, sets,
         target_reps, rest_between_sets, duration_seconds, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      [
        programId,
        position,
        block.exerciseId,
        block.sets ?? null,
        json(block.targetReps),
        json(block.restBetweenSets),
        block.durationSeconds ?? null,
        block.note ?? null
      ]
    )
    rows.push(row)
  }
  return rows
}

export async function insertProgram(
  tx: DriverHandle,
  p: ProgramInput & Pick<Program, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Program> {
  const [row] = await tx.query<ProgramRow>(
    `INSERT INTO programs (id, name, description, initial_warmup_seconds,
       default_rest_seconds, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    [p.id, ...programValues(p), p.createdAt, p.updatedAt]
  )
  return toProgram(row, await insertBlocks(tx, p.id, p.blocks))
}

/** Replaces the Program's fields and Blocks; undefined when there is no such Program. */
export async function updateProgram(
  tx: DriverHandle,
  id: string,
  p: ProgramInput & Pick<Program, 'updatedAt'>
): Promise<Program | undefined> {
  const [row] = await tx.query<ProgramRow>(
    `UPDATE programs SET name = ?, description = ?, initial_warmup_seconds = ?,
       default_rest_seconds = ?, updated_at = ?
     WHERE id = ? RETURNING *`,
    [...programValues(p), p.updatedAt, id]
  )
  if (!row) return undefined
  await tx.exec('DELETE FROM program_blocks WHERE program_id = ?', [id])
  return toProgram(row, await insertBlocks(tx, id, p.blocks))
}

export function createProgramsRepository(
  driver: Driver,
  changes = createChangeSignal(),
  exerciseChanges = createChangeSignal()
) {
  return {
    subscribe: changes.subscribe,

    async list(): Promise<Program[]> {
      const rows = await driver.query<ProgramRow & Partial<BlockRow>>(
        `SELECT p.*, b.* FROM programs p
         LEFT JOIN program_blocks b ON b.program_id = p.id
         ORDER BY p.name COLLATE NOCASE, p.id, b.position`
      )
      const programs = new Map<string, { row: ProgramRow; blocks: BlockRow[] }>()
      for (const row of rows) {
        const entry = programs.get(row.id) ?? { row, blocks: [] }
        programs.set(row.id, entry)
        if (row.exercise_id) entry.blocks.push(row as BlockRow)
      }
      return [...programs.values()].map(({ row, blocks }) =>
        toProgram(row, blocks)
      )
    },

    async create(input: ProgramInput): Promise<Program> {
      const now = new Date().toISOString()
      const program = await driver.transaction(async tx => {
        assertValid(input)
        return insertProgram(tx, {
          ...input,
          id: uuid.v4(),
          createdAt: now,
          updatedAt: now
        })
      })
      changes.notify()
      return program
    },

    /**
     * Saves a copy of a shared Program. Each Block keeps its Exercise when this
     * device has that id, else takes the Exercise with the same name, else a
     * new Exercise is created under that name. All of it or nothing is stored.
     */
    async importShared(shared: ShareableProgramData): Promise<Program> {
      const now = new Date().toISOString()
      let createdExercise = false
      const program = await driver.transaction(async tx => {
        assertValid(shared)
        const blocks: ProgramBlock[] = []
        for (const { exerciseName, ...block } of shared.blocks) {
          const [known] = await tx.query(
            'SELECT 1 FROM exercises WHERE id = ?',
            [block.exerciseId]
          )
          let exerciseId = known
            ? block.exerciseId
            : exerciseName && (await exerciseNamed(tx, exerciseName))
          if (!exerciseId) {
            if (!exerciseName) {
              throw new Error(
                'This code names an Exercise this device does not have'
              )
            }
            exerciseId = (await createExercise(tx, { name: exerciseName })).id
            createdExercise = true
          }
          blocks.push({ ...block, exerciseId })
        }
        return insertProgram(tx, {
          name: shared.name,
          description: shared.description,
          blocks,
          initialWarmup: shared.initialWarmup,
          defaultRestBetweenExercises: shared.defaultRestBetweenExercises,
          id: uuid.v4(),
          createdAt: now,
          updatedAt: now
        })
      })
      if (createdExercise) exerciseChanges.notify()
      changes.notify()
      return program
    },

    async update(id: string, input: ProgramInput): Promise<Program> {
      const program = await driver.transaction(async tx => {
        assertValid(input)
        const updated = await updateProgram(tx, id, {
          ...input,
          updatedAt: new Date().toISOString()
        })
        if (!updated) throw new Error(`Program ${id} not found`)
        return updated
      })
      changes.notify()
      return program
    },

    async remove(ids: readonly string[]): Promise<void> {
      if (!ids.length) return
      await driver.exec(
        `DELETE FROM programs WHERE id IN (${placeholders(ids)})`,
        ids
      )
      changes.notify()
    }
  }
}

export type ProgramsRepository = ReturnType<typeof createProgramsRepository>
