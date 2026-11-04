/**
 * ProgramListItem - Specialized list item for programs with inline actions:
 * a kebab opens an Edit / Delete action sheet.
 */

import { haptics } from '@/lib/haptics'
import { formatCount } from '@/lib/utils'
import { theme } from '@/theme/theme'
import type { Program } from '@/types'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Checkbox } from '@/components/ui'

export interface ProgramListItemProps {
  program: Program
  onStart: (program: Program) => void
  onEdit: (program: Program) => void
  onDelete?: (program: Program) => void
  selected?: boolean
  onSelectionChange?: (selected: boolean) => void
  showMetadata?: boolean
  style?: ViewStyle
}

export function ProgramListItem({
  program,
  onStart,
  onEdit,
  onDelete,
  selected = false,
  onSelectionChange,
  showMetadata = true,
  style
}: ProgramListItemProps) {
  const [menuVisible, setMenuVisible] = useState(false)
  const insets = useSafeAreaInsets()

  const inSelectionMode = Boolean(onSelectionChange)

  // Stats
  const exerciseCount = program.blocks.filter(b => b.type === 'exercise').length
  const totalSets = program.blocks
    .filter(b => b.type === 'exercise')
    .reduce((sum, b) => sum + (b.sets ?? 1), 0)

  const handleItemPress = () => onStart(program)
  const handleSelectionPress = () => onSelectionChange?.(!selected)

  const openMenu = () => {
    haptics.buttonTap()
    setMenuVisible(true)
  }
  const closeMenu = () => setMenuVisible(false)
  const handleEditFromMenu = () => {
    setMenuVisible(false)
    onEdit(program)
  }
  const handleDeleteFromMenu = () => {
    setMenuVisible(false)
    onDelete?.(program)
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        selected && styles.containerSelected,
        pressed && styles.containerPressed,
        style
      ]}
      onPress={inSelectionMode ? handleSelectionPress : handleItemPress}
    >
      <View style={styles.iconContainer}>
        <Ionicons name="barbell" size={20} color={theme.colors.primary} />
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {program.name}
        </Text>

        {showMetadata && (
          <Text style={styles.meta} numberOfLines={1}>
            {formatCount(exerciseCount, 'exercise')} ·{' '}
            {formatCount(totalSets, 'set')}
          </Text>
        )}
      </View>

      {inSelectionMode ? (
        <Checkbox checked={selected} />
      ) : (
        <Pressable style={styles.kebab} onPress={openMenu} hitSlop={8}>
          <Ionicons
            name="ellipsis-vertical"
            size={18}
            color={theme.colors.muted}
          />
        </Pressable>
      )}

      {menuVisible && (
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuOverlay} onPress={closeMenu}>
          <View
            style={[
              styles.menuSheet,
              { paddingBottom: insets.bottom + theme.spacing.xl }
            ]}
          >
            <Pressable style={styles.menuItem} onPress={handleEditFromMenu}>
              <Ionicons
                name="create-outline"
                size={20}
                color={theme.colors.text}
              />
              <Text style={styles.menuItemText}>Edit</Text>
            </Pressable>
            {onDelete && (
              <>
                <View style={styles.menuDivider} />
                <Pressable
                  style={styles.menuItem}
                  onPress={handleDeleteFromMenu}
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={theme.colors.danger}
                  />
                  <Text style={[styles.menuItemText, styles.menuItemDanger]}>
                    Delete
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </Pressable>
      </Modal>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.md
  },
  containerSelected: {
    backgroundColor: theme.colors.primaryTint,
    borderColor: theme.colors.borderActive
  },
  containerPressed: {
    transform: [{ scale: 0.98 }]
  },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center'
  },
  content: {
    flex: 1,
    gap: 3
  },
  name: {
    ...theme.typography.bodyBold,
    color: theme.colors.text
  },
  meta: {
    ...theme.typography.caption,
    color: theme.colors.muted
  },
  kebab: {
    padding: theme.spacing.xs
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end'
  },
  menuSheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: theme.spacing.sm
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md
  },
  menuItemText: {
    ...theme.typography.body,
    color: theme.colors.text
  },
  menuItemDanger: {
    color: theme.colors.danger
  },
  menuDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.lg
  }
})

export default ProgramListItem
