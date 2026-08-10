/**
 * A promise-chain mutex.
 *
 * Drivers need it so a transaction can hold the connection across `await`
 * boundaries: without serialisation an unrelated `exec` can slip between two
 * statements of an in-flight transaction and get committed — or rolled back —
 * with it.
 */
export type Mutex = <T>(fn: () => Promise<T> | T) => Promise<T>

export function createMutex(): Mutex {
  let tail: Promise<unknown> = Promise.resolve()

  return function locked<T>(fn: () => Promise<T> | T): Promise<T> {
    // Chain off the tail regardless of how the previous holder settled, so one
    // rejection does not wedge the queue.
    const result = tail.then(fn, fn)
    tail = result.catch(() => undefined)
    return result
  }
}
