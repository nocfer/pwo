/**
 * Full-screen view of an Exercise's Media: a photo, or a video playing muted
 * and looping. Tapping anywhere closes it.
 */

import { mediaUri } from '@/lib/mediaFiles'
import { theme } from '@/theme/theme'
import type { ExerciseMedia } from '@/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useVideoPlayer, VideoView } from 'expo-video'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Props = {
  media: ExerciseMedia
  visible: boolean
  onClose: () => void
}

export function MediaViewer({ media, visible, onClose }: Props) {
  const insets = useSafeAreaInsets()
  const reducedMotion = useReducedMotion()
  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'none' : 'fade'}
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
        {media.kind === 'video' ? (
          // Mounted only while open, so closing releases the player.
          visible && <VideoPlayback uri={mediaUri(media.fileName)} />
        ) : (
          <Image
            source={{ uri: mediaUri(media.fileName) }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
          />
        )}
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

/**
 * Plays a video muted and looping from the moment it mounts, with no controls.
 * The file keeps its audio track; nothing ever plays it, and other apps' audio
 * (music during a Workout) keeps playing. The player is released on unmount.
 */
function VideoPlayback({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, p => {
    p.muted = true
    p.loop = true
    p.audioMixingMode = 'mixWithOthers'
    p.play()
  })
  return (
    // The tap that closes the viewer passes through to the backdrop.
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
      />
    </View>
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
