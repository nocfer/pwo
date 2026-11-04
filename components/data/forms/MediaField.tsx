/**
 * The Exercise form's Media row: a 56 px thumbnail (a dashed "+" when empty),
 * a label, a trash button and an Add/Replace chip that opens a sheet offering
 * a photo, a video of up to 15 s, or the library. Picking imports the file
 * into the media folder and hands it to `onChange`; the form decides when it
 * is saved.
 */

import { MediaThumbnail } from '@/components/media/MediaThumbnail'
import { ListRow, Sheet } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { VIDEO_MAX_SECONDS, videoSeconds } from '@/lib/exerciseMedia'
import {
  importPhoto,
  importVideo,
  pickMedia,
  type MediaSource
} from '@/lib/mediaFiles'
import { showError, showToast } from '@/lib/toast'
import { formatTime } from '@/lib/utils/format'
import { theme } from '@/theme/theme'
import type { ExerciseMedia } from '@/types'
import { Ionicons } from '@expo/vector-icons'
import type { ImagePickerAsset } from 'expo-image-picker'
import { useState } from 'react'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'

type Props = {
  value: ExerciseMedia | undefined
  onChange: (media: ExerciseMedia | undefined) => void
}

const DENIED: Record<MediaSource, string> = {
  camera: 'Camera access is off',
  video: 'Camera access is off',
  library: 'Photo access is off'
}

function label(media: ExerciseMedia | undefined) {
  if (!media) return 'No media'
  if (media.kind === 'photo') return 'Photo'
  return media.durationSeconds === undefined
    ? 'Video'
    : `Video · ${formatTime(media.durationSeconds)}`
}

/** Writes a picked asset into the media folder, or says why it can't. */
async function importAsset(asset: ImagePickerAsset) {
  if (asset.type !== 'video') return importPhoto(asset.uri)
  const seconds = videoSeconds(asset.duration)
  if (seconds === 'too-long') {
    showToast({
      type: 'info',
      text1: `That video is over ${VIDEO_MAX_SECONDS} s`,
      text2: 'Pick a shorter one, or record one here'
    })
    return undefined
  }
  return importVideo(asset.uri, seconds)
}

export function MediaField({ value, onChange }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  // The picker opens over the sheet, which closes once it returns.
  async function add(source: MediaSource) {
    haptics.buttonTap()
    setBusy(true)
    try {
      const picked = await pickMedia(source)
      setSheetOpen(false)
      if (picked === 'denied') {
        showToast({
          type: 'info',
          text1: DENIED[source],
          text2: 'Open Settings',
          onPress: () => void Linking.openSettings()
        })
      } else if (picked) {
        const media = await importAsset(picked)
        if (media) onChange(media)
      }
    } catch (error) {
      setSheetOpen(false)
      showError(
        "Couldn't add the media",
        error instanceof Error ? error.message : String(error)
      )
    } finally {
      setBusy(false)
    }
  }

  function openSheet() {
    haptics.buttonTap()
    setSheetOpen(true)
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Media</Text>
      <View style={styles.row}>
        <View style={[styles.tile, !value && styles.tileEmpty]}>
          {value ? (
            <MediaThumbnail media={value} />
          ) : (
            <Pressable
              onPress={openSheet}
              disabled={busy}
              style={styles.tileAdd}
              accessibilityRole="button"
              accessibilityLabel="Add media"
            >
              <Ionicons name="add" size={22} color={theme.colors.muted} />
            </Pressable>
          )}
        </View>
        <View style={styles.label}>
          <Text style={styles.title}>{label(value)}</Text>
          <Text style={styles.meta}>
            {value
              ? 'Tap the thumbnail to view'
              : `Photo or video up to ${VIDEO_MAX_SECONDS} s`}
          </Text>
        </View>
        {value && (
          <Pressable
            onPress={() => {
              haptics.buttonTap()
              onChange(undefined)
            }}
            hitSlop={10}
            style={styles.trash}
            accessibilityRole="button"
            accessibilityLabel="Remove media"
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color={theme.colors.danger}
            />
          </Pressable>
        )}
        <Pressable
          onPress={openSheet}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={value ? 'Replace media' : 'Add media'}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
        >
          <Text style={styles.chipText}>{value ? 'Replace' : 'Add'}</Text>
        </Pressable>
      </View>

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Add media"
      >
        <View style={styles.sources}>
          <ListRow
            leadingIcon="camera-outline"
            title="Take photo"
            meta="Resized to 1080 px"
            trailing="none"
            disabled={busy}
            onPress={() => void add('camera')}
          />
          <ListRow
            leadingIcon="videocam-outline"
            title="Record video"
            meta={`Up to ${VIDEO_MAX_SECONDS} s, plays muted`}
            trailing="none"
            disabled={busy}
            onPress={() => void add('video')}
          />
          <ListRow
            leadingIcon="images-outline"
            title="Choose from library"
            meta={`Photo or video up to ${VIDEO_MAX_SECONDS} s`}
            trailing="none"
            disabled={busy}
            onPress={() => void add('library')}
          />
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md
  },
  pressed: {
    transform: [{ scale: theme.motion.pressScale }]
  },
  tile: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.inset,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tileAdd: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tileEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderLight
  },
  label: {
    flex: 1
  },
  title: {
    ...theme.typography.bodyBold,
    color: theme.colors.text
  },
  meta: {
    ...theme.typography.caption,
    color: theme.colors.muted
  },
  trash: {
    padding: theme.spacing.xs
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primaryLight
  },
  chipText: {
    ...theme.typography.caption,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.primary
  },
  sources: {
    gap: theme.spacing.sm
  }
})
