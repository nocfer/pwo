import {
  useLiveQuery,
  type LocalStoreState
} from '@/context/RepositoryContext'
import type { ExercisesRepository } from '@/lib/repositories/exercises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../helpers/localStore'

// No renderer is installed, so a minimal stand-in for React's state, effect and
// context hooks runs the hook: setState re-renders, effects run after a render
// when their deps change.
const fake = vi.hoisted(() => ({
  context: null as unknown,
  states: [] as unknown[],
  effects: [] as { deps: unknown[]; cleanup?: void | (() => void) }[],
  queued: [] as (() => void)[],
  stateIndex: 0,
  effectIndex: 0,
  render: () => {}
}))

vi.mock('react', async () => ({
  ...(await vi.importActual<typeof import('react')>('react')),
  useContext: () => fake.context,
  useState: (initial: unknown) => {
    const i = fake.stateIndex++
    if (!(i in fake.states)) {
      fake.states[i] = typeof initial === 'function' ? initial() : initial
    }
    const set = (next: unknown) => {
      fake.states[i] = next
      fake.render()
    }
    return [fake.states[i], set]
  },
  useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
    const i = fake.effectIndex++
    const previous = fake.effects[i]
    if (previous?.deps.every((dep, k) => Object.is(dep, deps[k]))) return
    fake.queued.push(() => {
      if (typeof previous?.cleanup === 'function') previous.cleanup()
      fake.effects[i] = { deps, cleanup: effect() }
    })
  }
}))

function renderHook<P, R>(hook: (props: P) => R, initialProps: P) {
  let props = initialProps
  const result = { current: undefined as R }
  fake.render = () => {
    fake.stateIndex = 0
    fake.effectIndex = 0
    result.current = hook(props)
    fake.queued.splice(0).forEach(run => run())
  }
  fake.render()
  return {
    result,
    rerender(next: P) {
      props = next
      fake.render()
    },
    unmount() {
      fake.effects.forEach(e => typeof e.cleanup === 'function' && e.cleanup())
    }
  }
}

const names = (exercises: ExercisesRepository) =>
  exercises.list().then(list => list.map(e => e.name))
const count = (exercises: ExercisesRepository) =>
  exercises.list().then(list => list.length)

let local: TestLocalStore

beforeEach(async () => {
  local = await createTestLocalStore()
  fake.context = {
    status: 'ready',
    repositories: local.repositories,
    error: null
  } satisfies LocalStoreState
  fake.states = []
  fake.effects = []
})

afterEach(async () => {
  await local.close()
})

describe('useLiveQuery', () => {
  it('reads, and reads again when the Repository signals a change', async () => {
    const { result, unmount } = renderHook(
      () => useLiveQuery('exercises', names),
      null
    )
    expect(result.current).toEqual({ data: null, loading: true, error: null })
    await vi.waitFor(() => expect(result.current.data).toEqual([]))

    await local.repositories.exercises.create({
      name: 'Squat',
      category: 'strength',
      icon: 'barbell'
    })

    await vi.waitFor(() => expect(result.current.data).toEqual(['Squat']))
    unmount()
  })

  it('reports nothing from the old read once the read changes', async () => {
    const { result, rerender, unmount } = renderHook(
      read => useLiveQuery('exercises', read),
      names as (e: ExercisesRepository) => Promise<unknown>
    )
    await vi.waitFor(() => expect(result.current.data).toEqual([]))

    rerender(count)

    expect(result.current).toEqual({ data: null, loading: true, error: null })
    await vi.waitFor(() => expect(result.current.data).toBe(0))
    unmount()
  })

  it('returns a failed read as an error instead of throwing', async () => {
    const failure = new Error('bad row')
    const failing = () => Promise.reject(failure)
    const { result, unmount } = renderHook(
      () => useLiveQuery('exercises', failing),
      null
    )

    await vi.waitFor(() =>
      expect(result.current).toEqual({
        data: null,
        loading: false,
        error: failure
      })
    )
    unmount()
  })

  it('returns a LocalStore that failed to open as an error', () => {
    const failure = new Error('migration failed')
    fake.context = {
      status: 'error',
      repositories: null,
      error: failure
    } satisfies LocalStoreState

    const { result } = renderHook(() => useLiveQuery('exercises', names), null)

    expect(result.current).toEqual({
      data: null,
      loading: false,
      error: failure
    })
  })

  it('is loading while the LocalStore opens', () => {
    fake.context = {
      status: 'opening',
      repositories: null,
      error: null
    } satisfies LocalStoreState

    const { result } = renderHook(() => useLiveQuery('exercises', names), null)

    expect(result.current).toEqual({ data: null, loading: true, error: null })
  })

  it('reads nothing, and is not loading, without a read', () => {
    const { result } = renderHook(() => useLiveQuery('exercises', null), null)

    expect(result.current).toEqual({ data: null, loading: false, error: null })
  })
})
