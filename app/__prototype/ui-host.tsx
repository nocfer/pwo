import { NativeHost } from '@/components/ui/host'
import { Switch } from '@expo/ui'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { theme } from '@/theme/theme'

/**
 * THROWAWAY — ticket 10's smoke test.
 *
 * Proves `@expo/ui` renders through `NativeHost` on iOS, Android and web before
 * any screen depends on it. Delete with the rest of `app/__prototype`.
 */
export default function UiHostProbe() {
  const [on, setOn] = useState(true)

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <Text style={styles.title}>@expo/ui host probe</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Native Switch inside NativeHost</Text>
          <NativeHost matchContents>
            <Switch value={on} onValueChange={setOn} label="Rest timer sound" />
          </NativeHost>
        </View>

        <Text style={styles.note}>
          Dark scheme + lime seed come from NativeHost. On Android the lime is a
          tonal approximation — that is the finding, not a bug.
        </Text>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  safe: { flex: 1, padding: theme.spacing.lg, gap: theme.spacing.lg },
  title: {
    ...theme.typography.heading,
    color: theme.colors.text
  },
  card: {
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.lg,
    gap: theme.spacing.md
  },
  label: {
    ...theme.typography.caption,
    color: theme.colors.subtext
  },
  note: {
    ...theme.typography.caption,
    color: theme.colors.muted
  }
})
