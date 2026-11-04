import { Button, Segmented, Toggle } from '@/components/ui'
import {
  readRepositories,
  useLocalStoreState
} from '@/context/RepositoryContext'
import { useDisplayName } from '@/hooks/data'
import { pickBackupFile, saveBackupFile } from '@/lib/backupFile'
import { saveDisplayName } from '@/lib/displayName'
import { getHapticsEnabled, haptics, setHapticsEnabled } from '@/lib/haptics'
import { getInitials } from '@/lib/utils/format'
import { theme } from '@/theme/theme'
import Ionicons from '@expo/vector-icons/Ionicons'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { Fragment, type ReactNode, useCallback, useState } from 'react'
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const isWeb = Platform.OS === 'web'

// NOTE: most preference toggles below are still mocked with local state. The
// "Haptic feedback" toggle is real — it persists to MMKV via lib/haptics and
// gates every haptic in the app.

function showAlert(title: string, message: string) {
  if (isWeb) {
    window.alert(message)
  } else {
    Alert.alert(title, message)
  }
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

export default function ProfileScreen() {
  const localStore = useLocalStoreState()
  const displayName = useDisplayName()

  // Mocked preference state (see note above).
  const [units, setUnits] = useState<'lb' | 'kg'>('kg')
  const [workoutReminders, setWorkoutReminders] = useState(false)
  const [autoStartRest, setAutoStartRest] = useState(true)
  const [soundEffects, setSoundEffects] = useState(true)
  // Real, persisted preference (MMKV-backed via lib/haptics).
  const [hapticFeedback, setHapticFeedback] = useState(getHapticsEnabled)
  const handleHapticsChange = useCallback((enabled: boolean) => {
    setHapticsEnabled(enabled)
    setHapticFeedback(enabled)
    // Fire a confirming tap when turning on (no-ops when off, by design).
    if (enabled) haptics.buttonTap()
  }, [])

  // The name being edited; `null` while the editor is closed.
  const [nameDraft, setNameDraft] = useState<string | null>(null)

  const appVersion = Constants.expoConfig?.version ?? '1.1.0'

  const handleSaveName = useCallback(async () => {
    if (nameDraft === null) return
    try {
      await saveDisplayName(readRepositories(localStore).meta, nameDraft)
      setNameDraft(null)
    } catch (error) {
      showAlert('Name not saved', errorMessage(error))
    }
  }, [localStore, nameDraft])

  const handleBackup = useCallback(async () => {
    try {
      const { backup } = readRepositories(localStore)
      if (await saveBackupFile(await backup.create())) {
        showAlert('Backed up', 'Your Exercises, Programs and Logs are saved.')
      }
    } catch (error) {
      showAlert('Backup failed', errorMessage(error))
    }
  }, [localStore])

  const handleRestore = useCallback(async () => {
    try {
      const { backup } = readRepositories(localStore)
      const contents = await pickBackupFile()
      if (contents === null) return
      const added = await backup.restore(contents)
      showAlert(
        'Restored',
        `Added or updated ${added.exercises} Exercises, ${added.programs} Programs and ${added.logs} Logs.`
      )
    } catch (error) {
      showAlert('Nothing was restored', errorMessage(error))
    }
  }, [localStore])

  const handleImport = useCallback(() => {
    router.navigate('/library/scan')
  }, [])

  return (
    <SafeAreaView style={styles.container} edges={['top', 'right', 'left']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Name */}
        <Pressable
          style={({ pressed }) => [
            styles.nameHero,
            pressed && styles.nameHeroPressed
          ]}
          onPress={() => setNameDraft(displayName)}
          accessibilityRole="button"
          accessibilityLabel="Edit your name"
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {displayName}
          </Text>
          <Ionicons
            name="create-outline"
            size={18}
            color={theme.colors.muted}
          />
        </Pressable>

        {/* Preferences */}
        <SettingsSection label="Preferences">
          <SettingsRow
            icon="barbell"
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primaryLight}
            label="Units"
            right={
              <View style={styles.rowRight}>
                <Segmented
                  options={[
                    { value: 'lb', label: 'lb' },
                    { value: 'kg', label: 'kg' }
                  ]}
                  value={units}
                  onChange={setUnits}
                />
              </View>
            }
          />
          <SettingsRow
            icon="timer-outline"
            iconColor={theme.colors.info}
            iconBg={theme.colors.infoLight}
            label="Default rest"
            right={<ValueChevron value="1:30" />}
            onPress={() =>
              showAlert('Default rest', 'This preference is coming soon.')
            }
          />
          <SettingsRow
            icon="calendar-outline"
            iconColor={theme.colors.accent}
            iconBg={theme.colors.accentLight}
            label="Week starts"
            right={<ValueChevron value="Monday" />}
            onPress={() =>
              showAlert('Week starts', 'This preference is coming soon.')
            }
          />
        </SettingsSection>

        {/* Reminders */}
        <SettingsSection label="Reminders">
          <SettingsRow
            icon="notifications-outline"
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primaryLight}
            label="Workout reminders"
            sub="Weekdays · 6:00 PM"
            right={
              <Toggle
                value={workoutReminders}
                onChange={setWorkoutReminders}
                accessibilityLabel="Workout reminders"
              />
            }
          />
          <SettingsRow
            icon="play-outline"
            iconColor={theme.colors.info}
            iconBg={theme.colors.infoLight}
            label="Auto-start rest timer"
            right={
              <Toggle
                value={autoStartRest}
                onChange={setAutoStartRest}
                accessibilityLabel="Auto-start rest timer"
              />
            }
          />
        </SettingsSection>

        {/* Sound & haptics */}
        <SettingsSection label="Sound & haptics">
          <SettingsRow
            icon="volume-medium-outline"
            iconColor={theme.colors.accent}
            iconBg={theme.colors.accentLight}
            label="Sound effects"
            right={
              <Toggle
                value={soundEffects}
                onChange={setSoundEffects}
                accessibilityLabel="Sound effects"
              />
            }
          />
          <SettingsRow
            icon="phone-portrait-outline"
            iconColor={theme.colors.success}
            iconBg={theme.colors.successLight}
            label="Haptic feedback"
            right={
              <Toggle
                value={hapticFeedback}
                onChange={handleHapticsChange}
                accessibilityLabel="Haptic feedback"
              />
            }
          />
        </SettingsSection>

        {/* Data */}
        <SettingsSection label="Data">
          <SettingsRow
            icon="save-outline"
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primaryLight}
            label="Back up"
            sub="Save everything to a file"
            right={<ValueChevron />}
            onPress={handleBackup}
          />
          <SettingsRow
            icon="folder-open-outline"
            iconColor={theme.colors.success}
            iconBg={theme.colors.successLight}
            label="Restore"
            sub="Add what's in a backup file"
            right={<ValueChevron />}
            onPress={handleRestore}
          />
          <SettingsRow
            icon="qr-code-outline"
            iconColor={theme.colors.info}
            iconBg={theme.colors.infoLight}
            label="Import / Scan QR"
            right={<ValueChevron />}
            onPress={handleImport}
          />
        </SettingsSection>

        {/* About */}
        <SettingsSection label="About">
          <SettingsRow
            icon="information-circle-outline"
            iconColor={theme.colors.info}
            iconBg={theme.colors.infoLight}
            label="Version"
            right={<ValueChevron value={appVersion} hideChevron />}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            iconColor={theme.colors.success}
            iconBg={theme.colors.successLight}
            label="Privacy & terms"
            right={<ValueChevron />}
            onPress={() => showAlert('Privacy & terms', 'Coming soon.')}
          />
          <SettingsRow
            icon="star-outline"
            iconColor={theme.colors.accent}
            iconBg={theme.colors.accentLight}
            label="Rate PWO"
            right={<ValueChevron />}
            onPress={() => showAlert('Rate PWO', 'Thanks for your support!')}
          />
        </SettingsSection>
      </ScrollView>

      {/* Name editor */}
      <Modal
        visible={nameDraft !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setNameDraft(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setNameDraft(null)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={e => e.stopPropagation()}
          >
            <Text style={styles.modalTitle}>Your name</Text>
            <TextInput
              style={styles.input}
              placeholder="Athlete"
              placeholderTextColor={theme.colors.muted}
              value={nameDraft ?? ''}
              onChangeText={setNameDraft}
              onSubmitEditing={handleSaveName}
              autoFocus
              autoComplete="name"
              returnKeyType="done"
              maxLength={40}
            />
            <Button
              label="Save"
              variant="primary"
              size="lg"
              onPress={handleSaveName}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  )
}

function SettingsSection({
  label,
  children
}: {
  label: string
  children: ReactNode
}) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children]
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      <View style={styles.card}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.divider} />}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  )
}

function SettingsRow({
  icon,
  iconColor,
  iconBg,
  label,
  sub,
  right,
  onPress
}: {
  icon: keyof typeof Ionicons.glyphMap
  iconColor: string
  iconBg: string
  label: string
  sub?: string
  right?: ReactNode
  onPress?: () => void
}) {
  const content = (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={17} color={iconColor} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {right}
    </View>
  )

  if (!onPress) return content

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => pressed && styles.rowPressed}
      accessibilityRole="button"
    >
      {content}
    </Pressable>
  )
}

function ValueChevron({
  value,
  hideChevron = false
}: {
  value?: string
  hideChevron?: boolean
}) {
  return (
    <View style={styles.rowRight}>
      {value && <Text style={styles.rowValue}>{value}</Text>}
      {!hideChevron && (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={theme.colors.muted}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl * 2,
    gap: theme.spacing.lg
  },
  nameHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    ...theme.shadows.sm
  },
  nameHeroPressed: {
    backgroundColor: theme.colors.surfaceElevated
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.session.activeBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: {
    fontFamily: theme.fonts.display,
    fontSize: 18,
    color: theme.colors.primary
  },
  name: {
    flex: 1,
    fontFamily: theme.fonts.display,
    fontSize: 17,
    color: theme.colors.text
  },
  section: {
    gap: theme.spacing.sm
  },
  sectionLabel: {
    ...theme.typography.small,
    color: theme.colors.session.faint,
    fontFamily: theme.fonts.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 1.4,
    marginLeft: theme.spacing.xs
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    minHeight: 56
  },
  rowPressed: {
    backgroundColor: theme.colors.surfaceElevated
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowText: {
    flex: 1,
    gap: 1
  },
  rowLabel: {
    ...theme.typography.body,
    fontFamily: theme.fonts.medium,
    color: theme.colors.text
  },
  rowSub: {
    ...theme.typography.caption,
    color: theme.colors.muted
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs
  },
  rowValue: {
    ...theme.typography.caption,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.subtext
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginLeft: theme.spacing.lg + 32 + theme.spacing.md
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'center',
    padding: theme.spacing.xl
  },
  modalCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.xl,
    gap: theme.spacing.md
  },
  modalTitle: {
    ...theme.typography.h1,
    color: theme.colors.text
  },
  input: {
    ...theme.presets.input
  }
})
