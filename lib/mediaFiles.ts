/**
 * Media files on the device: picking a photo, writing it into the media folder
 * under the documents directory, resolving a stored file name to a URI, and
 * deleting a file. The database side is in `exerciseMedia.ts`.
 *
 * Only file names are stored, never URIs: the iOS app container path changes
 * across installs and some updates, so a name is resolved here at read time.
 * Native only; nothing on web calls these.
 */

import { photoResize } from '@/lib/exerciseMedia'
import type { ExerciseMedia } from '@/types'
import { Directory, File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { uuid } from 'expo-modules-core'

export type MediaSource = 'camera' | 'library'

const PICKERS = {
  camera: {
    request: ImagePicker.requestCameraPermissionsAsync,
    launch: ImagePicker.launchCameraAsync
  },
  library: {
    request: ImagePicker.requestMediaLibraryPermissionsAsync,
    launch: ImagePicker.launchImageLibraryAsync
  }
} satisfies Record<MediaSource, unknown>

const mediaFolder = () => new Directory(Paths.document, 'media')

/** The URI a stored Media file name resolves to on this install. */
export const mediaUri = (fileName: string) =>
  new File(mediaFolder(), fileName).uri

/**
 * Asks for access, then opens the camera or the photo library. Resolves the
 * picked photo's URI, null when the user backs out, or 'denied'.
 */
export async function pickPhoto(
  source: MediaSource
): Promise<string | null | 'denied'> {
  const { request, launch } = PICKERS[source]
  if (!(await request()).granted) return 'denied'
  const result = await launch({ mediaTypes: ['images'] })
  return result.canceled ? null : result.assets[0].uri
}

/** Writes the photo at `uri` into the media folder, resized to 1080 px on the long edge, as JPEG. */
export async function importPhoto(uri: string): Promise<ExerciseMedia> {
  const original = await ImageManipulator.manipulate(uri).renderAsync()
  const resize = photoResize(original.width, original.height)
  const image = resize
    ? await ImageManipulator.manipulate(original).resize(resize).renderAsync()
    : original
  const saved = await image.saveAsync({
    compress: 0.7,
    format: SaveFormat.JPEG
  })
  const folder = mediaFolder()
  folder.create({ idempotent: true })
  const file = new File(folder, `${uuid.v4()}.jpg`)
  new File(saved.uri).move(file)
  return { kind: 'photo', fileName: file.name }
}

/** Deletes a Media's file, if it is still there. Never throws. */
export function removeMediaFile(media: ExerciseMedia): void {
  try {
    const file = new File(mediaFolder(), media.fileName)
    if (file.exists) file.delete()
  } catch {
    // ponytail: a file that won't delete stays behind until the start-up
    // sweep of unreferenced media (Exercise Media ticket 04) removes it.
  }
}
