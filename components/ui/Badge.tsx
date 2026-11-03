/**
 * Badge — tiny uppercase, tracked label for provenance / status.
 *
 * Tones: custom (lime on tint) · coach (cyan) · pr (dark on lime) · new (dark
 * on lime — e.g. "2 NEW"). Non-interactive by design; purely informational.
 */

import { theme } from '@/theme/theme'
import { StyleSheet, Text, View } from 'react-native'

export type BadgeTone = 'custom' | 'coach' | 'pr' | 'new'

type Props = {
  label: string
  tone?: BadgeTone
}

const TONE: Record<BadgeTone, { bg: string; fg: string }> = {
  custom: { bg: theme.colors.primaryTint, fg: theme.colors.primary },
  coach: { bg: theme.colors.category.cardioBg, fg: theme.colors.info },
  pr: { bg: theme.colors.primary, fg: theme.colors.primaryTextOn },
  new: { bg: theme.colors.primary, fg: theme.colors.primaryTextOn }
}

export default function Badge({ label, tone = 'custom' }: Props) {
  const palette = TONE[tone]
  return (
    <View
      style={[styles.badge, { backgroundColor: palette.bg }]}
      accessibilityRole="text"
    >
      <Text style={[styles.label, { color: palette.fg }]}>
        {label.toUpperCase()}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.sm
  },
  label: {
    ...theme.typography.sectionLabel,
    fontFamily: theme.fonts.bold
  }
})
