/**
 * Media files on the device: picking a photo or video, writing it into the
 * media folder under the documents directory (a video with a JPEG thumbnail
 * next to it), resolving a stored file name to a URI, and deleting a Media's
 * files. The database side is in `exerciseMedia.ts`.
 *
 * Only file names are stored, never URIs: the iOS app container path changes
 * across installs and some updates, so a name is resolved here at read time.
 * Native only, except `listMediaFiles`, which finds no folder on web.
 */

import {
  mediaFileNames,
  photoResize,
  thumbnailFileName,
  VIDEO_MAX_SECONDS,
  videoSeconds
} from '@/lib/exerciseMedia'
import type { ExerciseMedia } from '@/types'
import { Directory, File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { uuid } from 'expo-modules-core'
import { createVideoPlayer, type VideoPlayer } from 'expo-video'

/** Take a photo, record a video, or choose either from the library. */
export type MediaSource = 'camera' | 'video' | 'library'

const camera = {
  request: ImagePicker.requestCameraPermissionsAsync,
  launch: ImagePicker.launchCameraAsync
}

const PICKERS = {
  camera: { ...camera, options: { mediaTypes: ['images'] } },
  video: {
    ...camera,
    options: {
      mediaTypes: ['videos'],
      videoMaxDuration: VIDEO_MAX_SECONDS,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium
    }
  },
  library: {
    request: ImagePicker.requestMediaLibraryPermissionsAsync,
    launch: ImagePicker.launchImageLibraryAsync,
    options: { mediaTypes: ['images', 'videos'] }
  }
} satisfies Record<
  MediaSource,
  { options: ImagePicker.ImagePickerOptions } & Record<string, unknown>
>

const JPEG = { compress: 0.7, format: SaveFormat.JPEG }

/** Long edge of a video's thumbnail; lists show it at 40-56 px. */
const THUMBNAIL_EDGE = 320

const mediaFolder = () => new Directory(Paths.document, 'media')

/** The URI a stored Media file name resolves to on this install. */
export const mediaUri = (fileName: string) =>
  new File(mediaFolder(), fileName).uri

/**
 * Asks for access, then opens the camera or the photo library. Resolves the
 * picked asset, null when the user backs out, or 'denied'.
 */
export async function pickMedia(
  source: MediaSource
): Promise<ImagePicker.ImagePickerAsset | null | 'denied'> {
  const { request, launch, options } = PICKERS[source]
  if (!(await request()).granted) return 'denied'
  const result = await launch(options)
  return result.canceled ? null : result.assets[0]
}

/** Writes the photo at `uri` into the media folder, resized to 1080 px on the long edge, as JPEG. */
async function importPhoto(uri: string): Promise<ExerciseMedia> {
  const original = await ImageManipulator.manipulate(uri).renderAsync()
  const resize = photoResize(original.width, original.height)
  const image = resize
    ? await ImageManipulator.manipulate(original).resize(resize).renderAsync()
    : original
  const saved = await image.saveAsync(JPEG)
  const folder = mediaFolder()
  folder.create({ idempotent: true })
  const file = new File(folder, `${uuid.v4()}.jpg`)
  new File(saved.uri).move(file)
  return { kind: 'photo', fileName: file.name }
}

/**
 * Writes a picked photo or video into the media folder, or answers 'too-long'
 * for a video past 15 s (trimming is out of scope).
 */
export async function importMedia(
  asset: ImagePicker.ImagePickerAsset
): Promise<ExerciseMedia | 'too-long'> {
  if (asset.type !== 'video') return importPhoto(asset.uri)
  const seconds = videoSeconds(asset.duration)
  // ponytail: a video whose length the picker didn't report is let in
  // unmeasured; read the player's duration if that ever happens on a device.
  if (seconds === 'too-long') return seconds
  return importVideo(asset.uri, seconds)
}

/**
 * Moves the video at `uri` into the media folder as it is (audio included;
 * nothing plays it) and writes its thumbnail, a JPEG of the first frame.
 */
async function importVideo(
  uri: string,
  durationSeconds: number | undefined
): Promise<ExerciseMedia> {
  const folder = mediaFolder()
  folder.create({ idempotent: true })
  const picked = new File(uri)
  const file = new File(folder, `${uuid.v4()}${picked.extension || '.mp4'}`)
  picked.move(file)
  const media: ExerciseMedia = {
    kind: 'video',
    fileName: file.name,
    durationSeconds
  }
  let player: VideoPlayer | undefined
  try {
    player = createVideoPlayer(file.uri)
    const [frame] = await player.generateThumbnailsAsync(0, {
      maxWidth: THUMBNAIL_EDGE,
      maxHeight: THUMBNAIL_EDGE
    })
    const still = await ImageManipulator.manipulate(frame).renderAsync()
    const saved = await still.saveAsync(JPEG)
    new File(saved.uri).move(new File(folder, thumbnailFileName(media)))
  } catch (error) {
    removeMediaFile(media)
    throw error
  } finally {
    player?.release()
  }
  return media
}

/** Deletes a Media's files (a video's thumbnail too), if still there. Never throws. */
export function removeMediaFile(media: ExerciseMedia): void {
  mediaFileNames(media).forEach(deleteMediaFileNamed)
}

/** Deletes one file from the media folder, if it is still there. Never throws. */
export function deleteMediaFileNamed(fileName: string): void {
  try {
    const file = new File(mediaFolder(), fileName)
    if (file.exists) file.delete()
  } catch {
    // ponytail: a file that won't delete stays behind until the next
    // start-up sweep (`sweepMediaFiles`) tries again.
  }
}

/** The names of the files in the media folder; none if it can't be read. */
export function listMediaFiles(): string[] {
  try {
    const folder = mediaFolder()
    if (!folder.exists) return []
    return folder
      .list()
      .filter(entry => entry instanceof File)
      .map(file => file.name)
  } catch {
    return []
  }
}
