import { useLiveQuery } from '@/context/RepositoryContext'
import type { ProgramsRepository } from '@/lib/repositories/programs'
import type { Program } from '@/types'

const NO_PROGRAMS: Program[] = []
const listPrograms = (programs: ProgramsRepository) => programs.list()

/** Every Program in the LocalStore, kept current. */
export function usePrograms() {
  const { data, loading, error } = useLiveQuery('programs', listPrograms)
  return { data: data ?? NO_PROGRAMS, loading, error }
}
