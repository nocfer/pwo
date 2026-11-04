/**
 * A still of an Exercise's Media that fills its parent (give the parent a size,
 * a radius and `overflow: 'hidden'`). Tapping it opens the full-screen viewer.
 */

import { MediaViewer } from '@/components/media/MediaViewer'
import { haptics } from '@/lib/haptics'
import { mediaUri } from '@/lib/mediaFiles'
import { theme } from '@/theme/theme'
import type { ExerciseMedia } from '@/types'
import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'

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
          source={{ uri: mediaUri(media.fileName) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={theme.motion.duration.fast}
        />
      </Pressable>
      <MediaViewer
        media={media}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
