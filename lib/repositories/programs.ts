/**
 * Programs, stored in the LocalStore: one `programs` row each, and its Blocks
 * as ordered `program_blocks` rows. A Block's Exercise is a foreign key, so the
 * store itself refuses a Block naming a missing Exercise and refuses to delete
 * an Exercise a Program still uses.
 */

import type { Driver, DriverHandle, SqlValue } from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'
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
    source: 'user',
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

export function programValues(input: ProgramInput): SqlValue[] {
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

export async function insertBlocks(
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

export function createProgramsRepository(
  driver: Driver,
  changes = createChangeSignal()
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
        const [row] = await tx.query<ProgramRow>(
          `INSERT INTO programs (id, name, description, initial_warmup_seconds,
             default_rest_seconds, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
          [uuid.v4(), ...programValues(input), now, now]
        )
        return toProgram(row, await insertBlocks(tx, row.id, input.blocks))
      })
      changes.notify()
      return program
    },

    async update(id: string, input: ProgramInput): Promise<Program> {
      const program = await driver.transaction(async tx => {
        assertValid(input)
        const [row] = await tx.query<ProgramRow>(
          `UPDATE programs SET name = ?, description = ?, initial_warmup_seconds = ?,
             default_rest_seconds = ?, updated_at = ?
           WHERE id = ? RETURNING *`,
          [...programValues(input), new Date().toISOString(), id]
        )
        if (!row) throw new Error(`Program ${id} not found`)
        await tx.exec('DELETE FROM program_blocks WHERE program_id = ?', [id])
        return toProgram(row, await insertBlocks(tx, id, input.blocks))
      })
      changes.notify()
      return program
    },

    async remove(ids: readonly string[]): Promise<void> {
      if (!ids.length) return
      await driver.exec(
        `DELETE FROM programs WHERE id IN (${ids.map(() => '?').join(', ')})`,
        ids
      )
      changes.notify()
    }
  }
}

export type ProgramsRepository = ReturnType<typeof createProgramsRepository>
