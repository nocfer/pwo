/**
 * ProgressCardError - Inline failed-load state for a Statistics card, shown
 * when the LocalStore can't be read. Shared so every progress card says so the
 * same way.
 */

import { ErrorScreen } from '@/components/common'
import { theme } from '@/theme/theme'
import { StyleSheet, View } from 'react-native'

type Props = {
  title: string
  message?: string
}

export default function ProgressCardError({
  title,
  message = "Your logged sessions couldn't be read on this device."
}: Props) {
  return (
    <View style={styles.card}>
      <ErrorScreen inline title={title} message={message} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    ...theme.shadows.sm
  }
})
