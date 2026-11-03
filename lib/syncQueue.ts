/**
 * syncQueue - Persistent offline write queue
 *
 * Backs the offline-first layer: when a Program mutation can't reach
 * the API (offline or a transient network failure), it's recorded here and
 * replayed in FIFO order on reconnect. Persisted in MMKV so a queued write
 * survives an app restart.
 */

import { storage } from '@/lib/mmkv'
import { STORAGE_KEYS } from '@/lib/storage-keys'
import type { PendingMutation } from '@/types'

const KEY = STORAGE_KEYS.DATA_SYNC_QUEUE

/** Read the full queue (oldest first). Tolerates corrupt/missing data. */
export function loadQueue(): PendingMutation[] {
  try {
    const raw = storage.getString(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    // Only Program writes are replayed.
    return Array.isArray(parsed)
      ? (parsed as PendingMutation[]).filter(e => e.entity === 'program')
      : []
  } catch {
    return []
  }
}

/** Overwrite the persisted queue with the given array. */
export function saveQueue(queue: PendingMutation[]): void {
  storage.set(KEY, JSON.stringify(queue))
}

/** Append an entry and return the updated queue. */
export function enqueue(
  entry: Omit<PendingMutation, 'id' | 'createdAt' | 'retryCount'>
): PendingMutation[] {
  const queue = loadQueue()
  const full: PendingMutation = {
    ...entry,
    id: `sq_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    createdAt: Date.now(),
    retryCount: 0
  }
  const next = [...queue, full]
  saveQueue(next)
  return next
}

export function clearQueue(): void {
  storage.remove(KEY)
}

/** Set of entity ids that currently have a queued write (for pending dots). */
export function pendingEntityIds(queue: PendingMutation[]): Set<string> {
  return new Set(queue.map(e => e.entityId))
}
