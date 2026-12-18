import { Host, type UniversalHostProps } from '@expo/ui'
import type { ReactNode } from 'react'
import { theme } from '@/theme/theme'

type NativeHostProps = {
  children: ReactNode
  style?: UniversalHostProps['style']
  matchContents?: UniversalHostProps['matchContents']
}

/**
 * The one place a native `Host` is configured.
 *
 * Native SwiftUI / Jetpack Compose content renders *inside* a Host, so the
 * colour scheme and the brand seed are set here instead of at every call site.
 *
 * Two things this does not fix, by design:
 *
 * - Android's `seedColor` runs Material's `SchemeTonalSpot`, so the lime that
 *   comes out is a *tonal* lime, not `#C6F24E`. The drift is real and this is
 *   where to look at it.
 * - `Host` is a sealed RN view: `matchContents` fixes its size at mount, per
 *   axis. Native content cannot flex beside RN content, and custom fonts
 *   (DM Sans, Space Grotesk) do not cross the boundary.
 *
 * See `.scratch/native-2026/research/platform-controls.md`.
 */
export function NativeHost({
  children,
  style,
  matchContents
}: NativeHostProps) {
  return (
    <Host
      colorScheme="dark"
      seedColor={theme.colors.primary}
      style={style}
      matchContents={matchContents}
    >
      {children}
    </Host>
  )
}
