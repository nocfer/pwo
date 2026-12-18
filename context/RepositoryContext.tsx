/**
 * Repository Context — the app's entry point to the data layer.
 *
 * Opens the LocalStore once at startup (migrations included) and hands its
 * state down the tree. Features read with `useLiveQuery` and write through
 * `readRepositories(useLocalStoreState())` at call time; nothing outside
 * `lib/db` ever sees a Driver or a SQL string.
 *
 * Tests pass a ready-made in-memory store via the `store` prop — see
 * `__tests__/helpers/localStore.tsx`.
 */

import { openLocalStore, type LocalStore } from '@/lib/db/localStore'
import { recordPendingSession } from '@/lib/completeSession'
import type { Repositories } from '@/lib/repositories'
import type { Unsubscribe } from '@/lib/repositories/changes'
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'

export type LocalStoreState =
  | { status: 'opening'; repositories: null; error: null }
  | { status: 'ready'; repositories: Repositories; error: null }
  | { status: 'error'; repositories: null; error: Error }

const OPENING_STATE: LocalStoreState = {
  status: 'opening',
  repositories: null,
  error: null
}

function readyState(store: LocalStore): LocalStoreState {
  return { status: 'ready', repositories: store.repositories, error: null }
}

const toError = (cause: unknown) =>
  cause instanceof Error ? cause : new Error(String(cause))

function errorState(cause: unknown): LocalStoreState {
  return { status: 'error', repositories: null, error: toError(cause) }
}

const RepositoryContext = createContext<LocalStoreState | null>(null)

/**
 * The one place that turns LocalStore state into Repositories, so every write
 * fails the same way while the LocalStore is opening or failed to open.
 */
export function readRepositories(state: LocalStoreState | null): Repositories {
  if (!state) {
    throw new Error('Repositories must be read within a RepositoryProvider')
  }
  if (state.status === 'error') {
    throw new Error('LocalStore failed to open', { cause: state.error })
  }
  if (state.status === 'opening') {
    throw new Error(
      'LocalStore is still opening — check useLocalStoreState().status before reading Repositories'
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
 * The startup sequence: open the LocalStore, report the outcome, record a
 * finished Session whose Log never landed, and close the LocalStore again if
 * we were unmounted before it finished. Written as a plain function —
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
      recordPendingSession(store.repositories.logs).catch(error =>
        console.error('[Logs] failed to record a finished Session', error)
      )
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
  // A store handed in (tests) is synchronous, so its state is derived rather
  // than mirrored into state from an effect. Only the asynchronously opened
  // store lives in state.
  const provided = useMemo(() => (store ? readyState(store) : null), [store])
  const [opened, setOpened] = useState<LocalStoreState>(OPENING_STATE)

  useEffect(() => {
    if (store) return
    return startLocalStore(setOpened)
  }, [store])

  const state = provided ?? opened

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

type LiveRepository = {
  [K in keyof Repositories]: Repositories[K] extends {
    subscribe(listener: () => void): Unsubscribe
  }
    ? K
    : never
}[keyof Repositories]

export type LiveQuery<T> = {
  data: T | null
  loading: boolean
  error: Error | null
}

/**
 * Reads through a Repository, and reads again whenever it signals a change.
 * This is how screens stay current: no version counters, no refetch calls.
 *
 * `loading` until the first read lands, including while the LocalStore is
 * still opening, and again whenever `read` changes, until that read lands.
 * `error` is the LocalStore failing to open or the read failing; it is never
 * thrown. A `null` read reads nothing. `read` is an effect dependency, so pass
 * a stable function.
 */
export function useLiveQuery<K extends LiveRepository, T>(
  key: K,
  read: ((repository: Repositories[K]) => Promise<T>) | null
): LiveQuery<T> {
  const { repositories, error: openError } = useLocalStoreState()
  const repository = read ? (repositories?.[key] ?? null) : null
  const [result, setResult] = useState<{
    repository?: Repositories[K]
    read?: typeof read
    value?: T
    error?: Error
  }>({})

  useEffect(() => {
    if (!repository || !read) return
    let active = true
    const load = () => {
      read(repository).then(
        value => {
          if (active) setResult({ repository, read, value })
        },
        error => {
          if (active) setResult({ repository, read, error: toError(error) })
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
  const current = result.repository === repository && result.read === read
  const error = openError ?? (current ? (result.error ?? null) : null)
  return {
    data: current && 'value' in result ? (result.value as T) : null,
    loading: Boolean(read) && !error && !current,
    error
  }
}
