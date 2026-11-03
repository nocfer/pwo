import { useLiveQuery, useLocalStoreState } from '@/context/RepositoryContext'
import { readDisplayName } from '@/lib/displayName'

/** The display name, re-read whenever it is saved. `undefined` while loading. */
export function useDisplayName(): string | undefined {
  return useLiveQuery(
    useLocalStoreState().repositories?.meta ?? null,
    readDisplayName
  )
}
