import {
  errorState,
  OPENING_STATE,
  readRepositories,
  readyState,
  RepositoryProvider
} from '@/context/RepositoryContext'
import { createMemoryDriver } from '@/lib/db/drivers/memory'
import { openLocalStore, type LocalStore } from '@/lib/db/localStore'
import { afterEach, describe, expect, it } from 'vitest'
import React from 'react'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../helpers/localStore'

// ---------------------------------------------------------------------------
// State transitions
// ---------------------------------------------------------------------------

describe('LocalStore state', () => {
  let store: LocalStore | null = null

  afterEach(async () => {
    await store?.close()
    store = null
  })

  it('starts out opening', () => {
    expect(OPENING_STATE).toEqual({
      status: 'opening',
      repositories: null,
      error: null
    })
  })

  it('carries the store Repositories once ready', async () => {
    store = await openLocalStore({
      createDriver: async () => createMemoryDriver()
    })

    expect(readyState(store)).toEqual({
      status: 'ready',
      repositories: store.repositories,
      error: null
    })
  })

  it('keeps the failure that stopped it opening', () => {
    const cause = new Error('migration failed')

    expect(errorState(cause)).toEqual({
      status: 'error',
      repositories: null,
      error: cause
    })
  })

  it('wraps a non-Error failure', () => {
    expect(errorState('disk full').error).toEqual(new Error('disk full'))
  })
})

// ---------------------------------------------------------------------------
// readRepositories — what useRepositories does
// ---------------------------------------------------------------------------

describe('readRepositories', () => {
  let store: LocalStore | null = null

  afterEach(async () => {
    await store?.close()
    store = null
  })

  it('returns the Repositories when the store is open', async () => {
    store = await openLocalStore({
      createDriver: async () => createMemoryDriver()
    })

    expect(readRepositories(readyState(store))).toBe(store.repositories)
  })

  it('explains itself when there is no provider', () => {
    expect(() => readRepositories(null)).toThrow(/within a RepositoryProvider/)
  })

  it('refuses to hand out Repositories while still opening', () => {
    expect(() => readRepositories(OPENING_STATE)).toThrow(/still opening/)
  })

  it('surfaces the open failure as the cause', () => {
    const cause = new Error('migration failed')

    const thrown = (() => {
      try {
        readRepositories(errorState(cause))
        return null
      } catch (error) {
        return error as Error
      }
    })()

    expect(thrown?.message).toMatch(/failed to open/)
    expect(thrown?.cause).toBe(cause)
  })
})

// ---------------------------------------------------------------------------
// The test helper
// ---------------------------------------------------------------------------

describe('createTestLocalStore', () => {
  let test: TestLocalStore | null = null

  afterEach(async () => {
    await test?.close()
    test = null
  })

  it('gives a migrated in-memory store', async () => {
    test = await createTestLocalStore()

    expect(test.store.driver.name).toBe('memory')
    expect(test.store.schemaVersion).toBeGreaterThan(0)
  })

  it('gives working Repositories', async () => {
    test = await createTestLocalStore()

    await test.repositories.meta.set('owner-id', 'abc')

    expect(await test.repositories.meta.get('owner-id')).toBe('abc')
  })

  it('wraps children in a provider backed by that store', async () => {
    test = await createTestLocalStore()
    const child = React.createElement('span', null, 'hello')

    const wrapped = test.wrap(child)

    expect(wrapped.type).toBe(RepositoryProvider)
    expect((wrapped.props as { store: LocalStore }).store).toBe(test.store)
    expect((wrapped.props as { children: unknown }).children).toBe(child)
  })

  it('isolates one test store from another', async () => {
    test = await createTestLocalStore()
    const other = await createTestLocalStore()

    await test.repositories.meta.set('owner-id', 'abc')

    expect(await other.repositories.meta.get('owner-id')).toBeNull()
    await other.close()
  })
})
