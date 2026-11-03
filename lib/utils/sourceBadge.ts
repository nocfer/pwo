/**
 * Source-badge presentation helper — maps an item's source (user / pt) to its
 * label, accent color, fill and optional border. Shared by Library program
 * cards and exercise rows so the Custom / Coach coding stays consistent.
 */

import { theme } from '@/theme/theme'

export type ItemSource = 'user' | 'pt'

type SourceBadge = {
  label: string
  color: string
  bg: string
  /** Optional border color (used for the Custom badge's lime hairline). */
  border?: string
}

const SOURCE_BADGES: Record<ItemSource, SourceBadge> = {
  user: {
    label: 'Custom',
    color: theme.colors.primary,
    bg: theme.colors.primaryTint,
    border: theme.colors.borderActive
  },
  pt: {
    label: 'Coach',
    color: theme.colors.info,
    bg: theme.colors.infoLight
  }
}

export function getSourceBadge(source: ItemSource): SourceBadge {
  return SOURCE_BADGES[source]
}
