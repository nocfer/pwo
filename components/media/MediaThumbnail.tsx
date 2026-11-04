/**
 * A still of an Exercise's Media that fills its parent (give the parent a size,
 * a radius and `overflow: 'hidden'`). A video shows its thumbnail and a small
 * play badge. Tapping it opens the full-screen viewer.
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

export function MediaThumbnail({ media }: { media: ExerciseMedia }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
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
          transition={theme.motion.duration.fast}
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
