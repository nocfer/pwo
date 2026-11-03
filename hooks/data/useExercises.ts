import { useLiveQuery } from '@/context/RepositoryContext'
import type { ExercisesRepository } from '@/lib/repositories/exercises'
import type { Exercise } from '@/types'
import { useMemo } from 'react'

const NO_EXERCISES: Exercise[] = []
const listExercises = (exercises: ExercisesRepository) => exercises.list()

/** Every Exercise in the LocalStore, kept current. */
export function useExercises() {
  const { data, loading, error } = useLiveQuery('exercises', listExercises)
  return { data: data ?? NO_EXERCISES, loading, error }
}

/** Exercise id → name, for every Exercise in the LocalStore. */
export function useExerciseNames(): Map<string, string> {
  const { data } = useExercises()
  return useMemo(() => new Map(data.map(e => [e.id, e.name])), [data])
}
