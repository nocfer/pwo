/**
 * Exercise Form Component
 * Clean, professional form for creating and editing exercises
 */

import { MediaField } from '@/components/data/forms/MediaField'
import { haptics } from '@/lib/haptics'
import { removeMediaFiles } from '@/lib/mediaFiles'
import { formatCategoryLabel } from '@/lib/utils'
import {
  VALID_EXERCISE_CATEGORIES,
  VALID_EXERCISE_ICONS,
  validateExercise
} from '@/lib/validation'
import { theme } from '@/theme/theme'
import type { ExerciseCategory, ExerciseMedia } from '@/types'
import Ionicons from '@expo/vector-icons/Ionicons'
import { TextField } from '@/components/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native'

export type ExerciseFormData = {
  name: string
  category: ExerciseCategory
  icon: string
}

/** What Save hands over. `media` is null when removed, absent when unchanged. */
export type ExerciseFormSave = ExerciseFormData & {
  media?: ExerciseMedia | null
}

export type ExerciseFormProps = {
  mode: 'create' | 'edit'
  initialData?: Partial<ExerciseFormData> & { media?: ExerciseMedia }
  onSave: (data: ExerciseFormSave) => Promise<void>
  onCancel: () => void
  saving?: boolean
}

export function ExerciseForm({
  mode,
  initialData,
  onSave,
  onCancel,
  saving = false
}: ExerciseFormProps) {
  const [formData, setFormData] = useState<ExerciseFormData>({
    name: initialData?.name || '',
    category: initialData?.category || 'strength',
    icon: initialData?.icon || 'barbell'
  })

  const [iconPickerOpen, setIconPickerOpen] = useState(false)

  const [initialMedia] = useState(initialData?.media)
  const [media, setMedia] = useState(initialMedia)
  // A file picked on this form and not saved yet: deleted when replaced,
  // removed, or left behind by closing the form without saving.
  const draft = useRef<ExerciseMedia | undefined>(undefined)
  const closed = useRef(false)
  const changeMedia = useCallback((next: ExerciseMedia | undefined) => {
    if (draft.current) removeMediaFiles(draft.current)
    // A photo still importing when the form closed is discarded on arrival.
    if (closed.current) {
      if (next) removeMediaFiles(next)
      return
    }
    draft.current = next
    setMedia(next)
  }, [])
  useEffect(() => {
    closed.current = false
    return () => {
      closed.current = true
      if (draft.current) removeMediaFiles(draft.current)
      draft.current = undefined
    }
  }, [])

  const updateField = useCallback(
    <K extends keyof ExerciseFormData>(
      field: K,
      value: ExerciseFormData[K]
    ) => {
      if (field === 'category') {
        haptics.buttonTap()
      }
      setFormData(prev => ({ ...prev, [field]: value }))
    },
    []
  )

  const handleSave = useCallback(async () => {
    const trimmed = formData.name.trim()

    const exerciseData = {
      name: trimmed,
      category: formData.category,
      icon: formData.icon
    }

    const validationResult = validateExercise(exerciseData as never)

    if (!validationResult.isValid) {
      haptics.formValidationError()
      const firstError = validationResult.errors[0]
      Alert.alert('Validation Error', firstError.message)
      return
    }

    // Saved, the draft is the Exercise's to keep, even if this unmounts
    // before the save resolves.
    const savedDraft = draft.current
    draft.current = undefined
    try {
      await onSave({
        ...formData,
        name: trimmed,
        media: media === initialMedia ? undefined : (media ?? null)
      })
      haptics.formSave()
    } catch (error) {
      draft.current = savedDraft
      haptics.formValidationError()
      Alert.alert(
        "Couldn't save",
        error instanceof Error ? error.message : String(error)
      )
    }
  }, [formData, media, initialMedia, onSave])

  const handleCancel = useCallback(() => {
    haptics.formCancel()
    onCancel()
  }, [onCancel])

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={handleCancel}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed
          ]}
        >
          <Ionicons name="close" size={24} color={theme.colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {mode === 'create' ? 'New Exercise' : 'Edit Exercise'}
        </Text>
        <Pressable
          onPress={handleSave}
          disabled={saving || !formData.name.trim()}
          style={({ pressed }) => [
            styles.saveButton,
            pressed && !saving && styles.saveButtonPressed,
            (saving || !formData.name.trim()) && styles.saveButtonDisabled
          ]}
        >
          <Text
            style={[
              styles.saveButtonText,
              (saving || !formData.name.trim()) && styles.saveButtonTextDisabled
            ]}
          >
            {saving ? 'Saving...' : 'Save'}
          </Text>
        </Pressable>
      </View>

      {/* Form Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Name Field */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Name</Text>
          <TextField
            value={formData.name}
            onChangeText={value => updateField('name', value)}
            placeholder="e.g. Bench Press"
            autoFocus={mode === 'create'}
            accessibilityLabel="Exercise name"
          />
        </View>

        {/* Category Field */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.categoryGrid}>
            {VALID_EXERCISE_CATEGORIES.map(category => {
              const isSelected = formData.category === category
              return (
                <Pressable
                  key={category}
                  onPress={() => updateField('category', category)}
                  style={[
                    styles.categoryOption,
                    isSelected && styles.categoryOptionSelected
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      isSelected && styles.categoryTextSelected
                    ]}
                  >
                    {formatCategoryLabel(category)}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        {/* Icon Field */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Icon</Text>
          <Pressable
            onPress={() => {
              haptics.buttonTap()
              setIconPickerOpen(true)
            }}
            style={({ pressed }) => [
              styles.iconSelector,
              pressed && styles.iconSelectorPressed
            ]}
          >
            <View style={styles.iconPreview}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name={
                    (formData.icon as keyof typeof Ionicons.glyphMap) || 'help'
                  }
                  size={24}
                  color={theme.colors.primary}
                />
              </View>
              <Text style={styles.iconName}>{formData.icon}</Text>
            </View>
            <View style={styles.changeButton}>
              <Text style={styles.changeButtonText}>Change</Text>
            </View>
          </Pressable>
        </View>

        {Platform.OS !== 'web' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Media</Text>
            <MediaField value={media} onChange={changeMedia} />
          </View>
        )}
      </ScrollView>

      {/* Icon Picker Modal */}
      <Modal
        visible={iconPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIconPickerOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIconPickerOpen(false)}
        >
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Icon</Text>
            </View>
            <ScrollView
              style={styles.iconGrid}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.iconGridContent}
            >
              {VALID_EXERCISE_ICONS.map(iconName => {
                const isSelected = formData.icon === iconName
                return (
                  <Pressable
                    key={iconName}
                    onPress={() => {
                      haptics.buttonTap()
                      updateField('icon', iconName)
                      setIconPickerOpen(false)
                    }}
                    style={[
                      styles.iconOption,
                      isSelected && styles.iconOptionSelected
                    ]}
                  >
                    <Ionicons
                      name={iconName as keyof typeof Ionicons.glyphMap}
                      size={24}
                      color={
                        isSelected ? theme.colors.primary : theme.colors.subtext
                      }
                    />
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.background
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  backButtonPressed: {
    backgroundColor: theme.colors.surfaceElevated
  },
  headerTitle: {
    ...theme.typography.h2,
    color: theme.colors.text
  },
  saveButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary
  },
  saveButtonPressed: {
    opacity: 0.9
  },
  saveButtonDisabled: {
    backgroundColor: theme.colors.border
  },
  saveButtonText: {
    ...theme.typography.bodyBold,
    color: theme.colors.primaryTextOn
  },
  saveButtonTextDisabled: {
    color: theme.colors.muted
  },
  scrollView: {
    flex: 1
  },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xl
  },
  section: {
    gap: theme.spacing.md
  },
  sectionTitle: {
    ...theme.typography.small,
    color: theme.colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: theme.spacing.xs
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm
  },
  categoryOption: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border
  },
  categoryOptionSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary
  },
  categoryText: {
    ...theme.typography.bodyBold,
    color: theme.colors.subtext
  },
  categoryTextSelected: {
    color: theme.colors.primaryTextOn
  },
  iconSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md
  },
  iconSelectorPressed: {
    transform: [{ scale: 0.98 }]
  },
  iconPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconName: {
    ...theme.typography.body,
    color: theme.colors.text
  },
  changeButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primaryLight
  },
  changeButtonText: {
    ...theme.typography.caption,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.primary
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxHeight: '70%',
    paddingBottom: theme.spacing.xxl
  },
  modalHandle: {
    width: 36,
    height: 4,
    backgroundColor: theme.colors.borderLight,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm
  },
  modalHeader: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight
  },
  modalTitle: {
    ...theme.typography.h2,
    color: theme.colors.text,
    textAlign: 'center'
  },
  iconGrid: {
    flex: 1
  },
  iconGridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: theme.spacing.lg,
    gap: theme.spacing.sm
  },
  iconOption: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.inset,
    borderWidth: 1,
    borderColor: theme.colors.border
  },
  iconOptionSelected: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary
  }
})
