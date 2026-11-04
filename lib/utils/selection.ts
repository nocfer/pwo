import { Platform } from 'react-native'

import { theme } from '@/theme/theme'

/**
 * Highlight colour for text selection.
 *
 * Android paints `selectionColor` exactly, so a solid lime block would leave the
 * white input text at ~1.2:1 — hence the 35% wash (≈6:1). iOS maps the prop to
 * `tintColor` and applies its own translucency to the selection, so it keeps the
 * solid lime (which is also the caret colour there).
 */
export const selectionColor =
  Platform.OS === 'android'
    ? theme.colors.primarySelection
    : theme.colors.primary
