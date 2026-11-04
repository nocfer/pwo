/**
 * A still of an Exercise's Media that fills its parent (give the parent a size),
 * clipped to `radius`. A video shows its thumbnail and a small play badge.
 * Tapping it opens the full-screen viewer. A tile under 44 px passes `hitSlop`;
 * its parent must then not clip (`overflow: 'hidden'`), or the slop is cut off.
 */

import { MediaViewer } from '@/components/media/MediaViewer'
import { thumbnailFileName } from '@/lib/exerciseMedia'
import { haptics } from '@/lib/haptics'
import { mediaUri } from '@/lib/mediaFiles'
import { theme } from '@/theme/theme'
import type { ExerciseMedia } from '@/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

type Props = {
  media: ExerciseMedia
  radius?: number
  hitSlop?: number
}

export function MediaThumbnail({ media, radius, hitSlop }: Props) {
  const [open, setOpen] = useState(false)
  const reducedMotion = useReducedMotion()
  return (
    <>
      <Pressable
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, overflow: 'hidden' }
        ]}
        hitSlop={hitSlop}
        onPress={() => {
          haptics.buttonTap()
          setOpen(true)
        }}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Open ${media.kind}`}
      >
        <Image
          source={{ uri: mediaUri(thumbnailFileName(media)) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={reducedMotion ? 0 : theme.motion.duration.fast}
        />
        {media.kind === 'video' && (
          <View style={styles.playBadge} pointerEvents="none">
            <Ionicons name="play" size={8} color={theme.colors.text} />
          </View>
        )}
      </Pressable>
      <MediaViewer
        media={media}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

const styles = StyleSheet.create({
  playBadge: {
    position: 'absolute',
    top: theme.spacing.xs,
    left: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay
  }
})
