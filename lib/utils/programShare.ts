/**
 * Sharing a single Program by QR code. Exercise ids are minted per device, so
 * each shared Block also carries its Exercise's name, which is how the
 * importing device finds (or creates) the matching Exercise: see the Programs
 * Repository's `importShared`.
 */

import type {
  ShareableProgramData,
  SharedBlock
} from '@/lib/repositories/programs'
import { validateProgram } from '@/lib/validation'
import type { Program } from '@/types'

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
