/**
 * Sharing a single Program by QR code. Exercise ids are minted per device, so
 * each shared Block also carries its Exercise's name, which is how the
 * importing device finds (or creates) the matching Exercise.
 */

import type { Repositories } from '@/lib/repositories'
import type { ProgramInput } from '@/lib/repositories/programs'
import { validateProgram } from '@/lib/validation'
import type { Program, ProgramBlock } from '@/types'

export type SharedBlock = ProgramBlock & { exerciseName?: string }

export type ShareableProgramData = Omit<ProgramInput, 'blocks'> & {
  blocks: SharedBlock[]
}

export function encodeProgramForShare(
  program: Program,
  exerciseNames: ReadonlyMap<string, string>
): string {
  const shareable: ShareableProgramData = {
    name: program.name,
    description: program.description,
    blocks: program.blocks.map(block => ({
      ...block,
      exerciseName: exerciseNames.get(block.exerciseId)
    })),
    initialWarmup: program.initialWarmup,
    defaultRestBetweenExercises: program.defaultRestBetweenExercises
  }
  return JSON.stringify(shareable)
}

export function decodeProgramFromShare(data: string): ShareableProgramData {
  let parsed: unknown
  try {
    parsed = JSON.parse(data)
  } catch {
    throw new Error('Invalid JSON format')
  }
  const names = (parsed as { blocks?: SharedBlock[] } | null)?.blocks?.map(
    b => b?.exerciseName
  )
  if (
    !validateProgram(parsed).isValid ||
    names?.some(name => name !== undefined && typeof name !== 'string')
  ) {
    throw new Error('Invalid program data structure')
  }
  return parsed as ShareableProgramData
}

/**
 * Saves a copy of a shared Program. Each Block keeps its Exercise when this
 * device has that id, else takes the Exercise with the same name, else a new
 * Exercise is created under that name. Nothing is created unless every Block
 * resolves.
 */
export async function importSharedProgram(
  { exercises, programs }: Pick<Repositories, 'exercises' | 'programs'>,
  shared: ShareableProgramData
): Promise<Program> {
  const { isValid, errors } = validateProgram(shared)
  if (!isValid) throw new Error(errors[0].message)

  const local = await exercises.list()
  const ids = new Set(local.map(e => e.id))
  const idByName = new Map(local.map(e => [e.name.toLowerCase(), e.id]))
  const resolve = ({ exerciseId, exerciseName }: SharedBlock) =>
    ids.has(exerciseId)
      ? exerciseId
      : exerciseName && idByName.get(exerciseName.toLowerCase())

  if (shared.blocks.some(b => !resolve(b) && !b.exerciseName)) {
    throw new Error('This code names an Exercise this device does not have')
  }
  for (const block of shared.blocks) {
    if (!resolve(block)) {
      const created = await exercises.create({ name: block.exerciseName! })
      idByName.set(block.exerciseName!.toLowerCase(), created.id)
    }
  }

  return programs.create({
    name: shared.name,
    description: shared.description,
    blocks: shared.blocks.map(({ exerciseName, ...block }) => ({
      ...block,
      exerciseId: resolve({ ...block, exerciseName }) as string
    })),
    initialWarmup: shared.initialWarmup,
    defaultRestBetweenExercises: shared.defaultRestBetweenExercises
  })
}
