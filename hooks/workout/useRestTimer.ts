import { haptics } from '@/lib/haptics'
import {
  cancelRestTimerNotification,
  requestNotificationPermission,
  scheduleRestTimerNotification
} from '@/lib/notifications'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useWorkoutExecution } from './useWorkoutExecution'

type UseRestTimerOptions = {
  now?: () => number
}

type UseRestTimerReturn = {
  remainingMs: number
  isActive: boolean
  dismiss: () => void
}

/** Pure rest-countdown math — shared by the initial state, the effect and the
 *  rAF tick so there is one definition of "how much rest is left". */
function remainingMsAt(
  timer: { isActive: boolean; startedAt: number; durationMs: number },
  at: number
): number {
  if (!timer.isActive) return 0
  return Math.max(0, timer.startedAt + timer.durationMs - at)
}

export function useRestTimer(
  options?: UseRestTimerOptions
): UseRestTimerReturn {
  const { state, dismissRestTimer } = useWorkoutExecution()
  const { restTimer } = state

  const getNow = options?.now ?? Date.now

  const notificationIdRef = useRef<string | null>(null)
  const notificationPendingRef = useRef(false)
  const permissionRequestedRef = useRef(false)
  const didFireFinishRef = useRef(false)

  const computeRemaining = useCallback(
    () => remainingMsAt(restTimer, getNow()),
    [restTimer, getNow]
  )

  // Seed from the injected clock directly (not through a ref) so the first
  // paint already shows the right value.
  const [remainingMs, setRemainingMs] = useState(() =>
    remainingMsAt(restTimer, getNow())
  )
  const lastSecondRef = useRef(-1)

  // Request notification permission once
  useEffect(() => {
    if (permissionRequestedRef.current) return
    permissionRequestedRef.current = true
    requestNotificationPermission()
  }, [])

  // Schedule/cancel notification when timer starts/stops
  useEffect(() => {
    if (restTimer.isActive) {
      didFireFinishRef.current = false
      // Cancel any previously scheduled notification before (re)scheduling —
      // e.g. after EXTEND_REST shifts startedAt — so the old one can't fire
      // early and orphaned notifications don't accumulate.
      if (notificationIdRef.current) {
        cancelRestTimerNotification(notificationIdRef.current)
        notificationIdRef.current = null
      }
      const remaining = restTimer.startedAt + restTimer.durationMs - getNow()
      if (remaining > 0) {
        notificationPendingRef.current = true
        scheduleRestTimerNotification(remaining).then(id => {
          notificationPendingRef.current = false
          if (id && restTimer.isActive) {
            notificationIdRef.current = id
          } else if (id) {
            cancelRestTimerNotification(id)
          }
        })
      }
    } else {
      if (notificationIdRef.current) {
        cancelRestTimerNotification(notificationIdRef.current)
        notificationIdRef.current = null
      }
    }
  }, [restTimer.isActive, restTimer.startedAt, restTimer.durationMs, getNow])

  // Countdown loop
  useEffect(() => {
    if (!restTimer.isActive) {
      lastSecondRef.current = -1
      return
    }

    const ms = computeRemaining()
    if (ms <= 0 && !didFireFinishRef.current) {
      didFireFinishRef.current = true
      setRemainingMs(0)
      haptics.restTimerFinished()
      if (notificationIdRef.current) {
        cancelRestTimerNotification(notificationIdRef.current)
        notificationIdRef.current = null
      }
      dismissRestTimer()
      return
    }

    let rafId: number
    const tick = () => {
      const current = computeRemaining()
      if (current <= 0 && !didFireFinishRef.current) {
        didFireFinishRef.current = true
        setRemainingMs(0)
        haptics.restTimerFinished()
        if (notificationIdRef.current) {
          cancelRestTimerNotification(notificationIdRef.current)
          notificationIdRef.current = null
        }
        dismissRestTimer()
        return
      }
      const second = Math.floor(current / 1000)
      if (second !== lastSecondRef.current) {
        setRemainingMs(current)
        lastSecondRef.current = second
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [
    restTimer.isActive,
    restTimer.startedAt,
    restTimer.durationMs,
    computeRemaining,
    dismissRestTimer
  ])

  // Clean up notification on unmount
  useEffect(() => {
    return () => {
      if (notificationIdRef.current) {
        cancelRestTimerNotification(notificationIdRef.current)
      }
    }
  }, [])

  const dismiss = useCallback(() => {
    if (notificationIdRef.current) {
      cancelRestTimerNotification(notificationIdRef.current)
      notificationIdRef.current = null
    }
    dismissRestTimer()
  }, [dismissRestTimer])

  return {
    // Derived: with no timer running there is no rest left, whatever the loop
    // last wrote into state.
    remainingMs: restTimer.isActive ? remainingMs : 0,
    isActive: restTimer.isActive,
    dismiss
  }
}
