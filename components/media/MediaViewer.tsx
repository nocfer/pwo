/**
 * Full-screen view of an Exercise's Media. Tapping anywhere closes it.
 */

import { mediaUri } from '@/lib/mediaFiles'
import { theme } from '@/theme/theme'
import type { ExerciseMedia } from '@/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Props = {
  media: ExerciseMedia
  visible: boolean
  onClose: () => void
}

export function MediaViewer({ media, visible, onClose }: Props) {
  const insets = useSafeAreaInsets()
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        <Image
          source={{ uri: mediaUri(media.fileName) }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
        />
        <View
          style={[styles.close, { top: insets.top + theme.spacing.md }]}
          pointerEvents="none"
        >
          <Ionicons name="close" size={22} color={theme.colors.text} />
        </View>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  close: {
    position: 'absolute',
    right: theme.spacing.lg,
    width: 40,
    height: 40,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
