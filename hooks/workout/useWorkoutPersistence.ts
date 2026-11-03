import { storage } from '@/lib/mmkv'
import { STORAGE_KEYS } from '@/lib/storage-keys'
import { useEffect } from 'react'
import { useWorkoutExecution } from './useWorkoutExecution'

/**
 * Mirrors the Session's state to MMKV on every change, finished state
 * included: only `completeSession` clears it, once the Log is written.
 */
export function useWorkoutPersistence(): void {
  const { state } = useWorkoutExecution()

  useEffect(() => {
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(state))
  }, [state])
}
