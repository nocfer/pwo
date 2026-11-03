import { useLiveQuery, useLocalStoreState } from '@/context/RepositoryContext'
import { readDisplayName } from '@/lib/displayName'

/** The Display name, re-read whenever it is saved. Empty while loading. */
export function useDisplayName(): string {
  return (
    useLiveQuery(
      useLocalStoreState().repositories?.meta ?? null,
      readDisplayName
    ) ?? ''
  )
}
