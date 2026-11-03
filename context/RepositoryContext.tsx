/**
 * Repository Context — the app's entry point to the data layer.
 *
 * Opens the LocalStore once at startup (migrations included) and hands the
 * Repositories down the tree, the way AuthProvider and DataProvider hand down
 * their own state. Features call `useRepositories()`; nothing outside `lib/db`
 * ever sees a Driver or a SQL string.
 *
 * Tests pass a ready-made in-memory store via the `store` prop — see
 * `__tests__/helpers/localStore.tsx`.
 */

import { openLocalStore, type LocalStore } from '@/lib/db/localStore'
import type { Repositories } from '@/lib/repositories'
import type { Unsubscribe } from '@/lib/repositories/changes'
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from 'react'

export type LocalStoreState =
  | { status: 'opening'; repositories: null; error: null }
  | { status: 'ready'; repositories: Repositories; error: null }
  | { status: 'error'; repositories: null; error: Error }

export const OPENING_STATE: LocalStoreState = {
  status: 'opening',
  repositories: null,
  error: null
}

export function readyState(store: LocalStore): LocalStoreState {
  return { status: 'ready', repositories: store.repositories, error: null }
}

export function errorState(cause: unknown): LocalStoreState {
  return {
    status: 'error',
    repositories: null,
    error: cause instanceof Error ? cause : new Error(String(cause))
  }
}

const RepositoryContext = createContext<LocalStoreState | null>(null)

/**
 * The one place that turns LocalStore state into Repositories, so every caller
 * fails the same way. Exported for tests; use `useRepositories` in components.
 */
export function readRepositories(state: LocalStoreState | null): Repositories {
  if (!state) {
    throw new Error('useRepositories must be used within a RepositoryProvider')
  }
  if (state.status === 'error') {
    throw new Error('LocalStore failed to open', { cause: state.error })
  }
  if (state.status === 'opening') {
    throw new Error(
      'LocalStore is still opening — check useLocalStore().status before reading Repositories'
    )
  }
  return state.repositories
}

type RepositoryProviderProps = {
  children: ReactNode
  /**
   * An already-open LocalStore to use instead of opening one. When given, the
   * provider does not own it and will not close it — whoever opened it does.
   */
  store?: LocalStore
}

/**
 * The startup sequence: open the LocalStore, report the outcome, and close it
 * again if we were unmounted before it finished. Written as a plain function —
 * it is the whole of the provider's effect, and the only part with behaviour
 * worth testing.
 *
 * @returns the cleanup to run on unmount.
 */
export function startLocalStore(
  report: (state: LocalStoreState) => void,
  open: () => Promise<LocalStore> = openLocalStore
): () => void {
  let cancelled = false
  let opened: LocalStore | null = null

  open()
    .then(store => {
      opened = store
      if (cancelled) {
        void store.close()
        return
      }
      report(readyState(store))
    })
    .catch(error => {
      // Nothing consumes the LocalStore yet, so a failure here must not take
      // the app down — it is surfaced through state instead.
      console.error('[LocalStore] failed to open', error)
      if (!cancelled) report(errorState(error))
    })

  return () => {
    cancelled = true
    void opened?.close()
  }
}

export function RepositoryProvider({
  children,
  store
}: RepositoryProviderProps) {
  const [state, setState] = useState<LocalStoreState>(() =>
    store ? readyState(store) : OPENING_STATE
  )

  useEffect(() => {
    if (store) {
      setState(readyState(store))
      return
    }
    return startLocalStore(setState)
  }, [store])

  return (
    <RepositoryContext.Provider value={state}>
      {children}
    </RepositoryContext.Provider>
  )
}

/** LocalStore state, for screens that need to wait or show a failure. */
export function useLocalStoreState(): LocalStoreState {
  const state = useContext(RepositoryContext)
  if (!state) {
    throw new Error(
      'useLocalStoreState must be used within a RepositoryProvider'
    )
  }
  return state
}

/** The Repositories. Throws unless the LocalStore is open. */
export function useRepositories(): Repositories {
  return readRepositories(useContext(RepositoryContext))
}

/**
 * Reads through a Repository, and reads again whenever it signals a change.
 * This is how screens stay current: no version counters, no refetch calls.
 *
 * `undefined` until the first read lands, including while the LocalStore is
 * still opening (pass `null` for the Repository then), and again whenever
 * `repository` or `read` changes, until that read lands. A failed read is thrown
 * during render, for the nearest error boundary. `read` is an effect
 * dependency, so pass a stable function.
 */
export function useLiveQuery<
  R extends { subscribe(listener: () => void): Unsubscribe },
  T
>(repository: R | null, read: (repository: R) => Promise<T>): T | undefined {
  const [result, setResult] = useState<{
    repository?: R
    read?: (repository: R) => Promise<T>
    value?: T
    error?: unknown
  }>({})

  useEffect(() => {
    if (!repository) return
    let active = true
    const load = () => {
      read(repository).then(
        value => {
          if (active) setResult({ repository, read, value })
        },
        error => {
          if (active) setResult({ repository, read, error })
        }
      )
    }
    load()
    const unsubscribe = repository.subscribe(load)
    return () => {
      active = false
      unsubscribe()
    }
  }, [repository, read])

  // A result belongs to the read that produced it: when the arguments change,
  // report nothing until the new read lands rather than the old answer.
  if (result.repository !== repository || result.read !== read) return undefined
  if (result.error) throw result.error
  return result.value
}
