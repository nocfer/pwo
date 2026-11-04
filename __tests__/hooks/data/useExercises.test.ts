import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LocalStoreState } from '@/context/RepositoryContext'
import { useExerciseMedia } from '@/hooks/data/useExercises'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../../helpers/localStore'

// No renderer is installed: a minimal stand-in for React's hooks runs the hook
// (same approach as useLiveQuery.test.ts). setState re-renders; effects run
// after a render when their deps change; useMemo recomputes on changed deps.
const fake = vi.hoisted(() => ({
  context: null as unknown,
  states: [] as unknown[],
  effects: [] as { deps: unknown[]; cleanup?: void | (() => void) }[],
  memos: [] as { deps: unknown[]; value: unknown }[],
  queued: [] as (() => void)[],
  stateIndex: 0,
  effectIndex: 0,
  memoIndex: 0,
  render: () => {}
}))

const sameDeps = (a: unknown[] | undefined, b: unknown[]) =>
  !!a && a.every((dep, k) => Object.is(dep, b[k]))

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
    if (sameDeps(previous?.deps, deps)) return
    fake.queued.push(() => {
      if (typeof previous?.cleanup === 'function') previous.cleanup()
      fake.effects[i] = { deps, cleanup: effect() }
    })
  },
  useMemo: (compute: () => unknown, deps: unknown[]) => {
    const i = fake.memoIndex++
    if (!sameDeps(fake.memos[i]?.deps, deps)) {
      fake.memos[i] = { deps, value: compute() }
    }
    return fake.memos[i].value
  }
}))

function renderHook<R>(hook: () => R) {
  const result = { current: undefined as R }
  fake.render = () => {
    fake.stateIndex = 0
    fake.effectIndex = 0
    fake.memoIndex = 0
    result.current = hook()
    fake.queued.splice(0).forEach(run => run())
  }
  fake.render()
  return {
    result,
    unmount() {
      fake.effects.forEach(e => typeof e.cleanup === 'function' && e.cleanup())
    }
  }
}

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
  fake.memos = []
})

afterEach(async () => {
  await local.close()
})

describe('useExerciseMedia', () => {
  it('maps Exercise id to its Media from the LocalStore, skipping Exercises without one', async () => {
    const squat = await local.repositories.exercises.create({ name: 'Squat' })
    const plank = await local.repositories.exercises.create({ name: 'Plank' })
    await local.repositories.exercises.setMedia(squat.id, {
      kind: 'photo',
      fileName: 'squat.jpg'
    })

    const { result, unmount } = renderHook(() => useExerciseMedia())

    await vi.waitFor(() =>
      expect(result.current.get(squat.id)).toEqual({
        kind: 'photo',
        fileName: 'squat.jpg'
      })
    )
    expect(result.current.has(plank.id)).toBe(false)
    unmount()
  })

  it('picks up Media changed while it is mounted (e.g. mid-Workout)', async () => {
    const squat = await local.repositories.exercises.create({ name: 'Squat' })
    const { result, unmount } = renderHook(() => useExerciseMedia())
    await vi.waitFor(() => expect(result.current.size).toBe(0))

    await local.repositories.exercises.setMedia(squat.id, {
      kind: 'photo',
      fileName: 'new.jpg'
    })
    await vi.waitFor(() =>
      expect(result.current.get(squat.id)?.fileName).toBe('new.jpg')
    )

    await local.repositories.exercises.setMedia(squat.id, null)
    await vi.waitFor(() => expect(result.current.has(squat.id)).toBe(false))
    unmount()
  })
})
