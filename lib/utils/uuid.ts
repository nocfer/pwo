import * as Crypto from 'expo-crypto'

/**
 * The app's id generator. Domain ids are UUID v4 strings, generated on device
 * and never coordinated with a server (there is none — see ADR 0005).
 */
export function newId(): string {
  return Crypto.randomUUID()
}
