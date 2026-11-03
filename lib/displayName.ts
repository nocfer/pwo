/** The name the app greets the user by, kept in the LocalStore's `meta`. */

import type { MetaRepository } from '@/lib/repositories/meta'

const KEY = 'display-name'
const DEFAULT_DISPLAY_NAME = 'Athlete'

export async function readDisplayName(meta: MetaRepository): Promise<string> {
  return (await meta.get(KEY)) || DEFAULT_DISPLAY_NAME
}

export function saveDisplayName(
  meta: MetaRepository,
  name: string
): Promise<void> {
  return meta.set(KEY, name.trim())
}
