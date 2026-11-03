/**
 * How readers learn that a Repository's data changed: a Repository notifies
 * after every committed write, and readers re-read. The signal carries no
 * payload — the LocalStore is the only source of truth, so a re-read is always
 * right.
 */

export type Unsubscribe = () => void

export type ChangeSignal = ReturnType<typeof createChangeSignal>

export function createChangeSignal() {
  const listeners = new Set<() => void>()
  return {
    subscribe(listener: () => void): Unsubscribe {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    notify(): void {
      listeners.forEach(listener => listener())
    }
  }
}
