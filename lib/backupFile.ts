/**
 * Moving a Backup's contents in and out of a file, on iOS and Android. The web
 * version is `backupFile.web.ts`. Both resolve `false`/`null` when the user
 * cancels.
 */

import { Directory, File, Paths } from 'expo-file-system'
import { Platform, Share } from 'react-native'

const isCancel = (error: unknown) =>
  error instanceof Error && /cancel/i.test(error.message)

export async function saveBackupFile(contents: string): Promise<boolean> {
  const name = `pwo-backup-${new Date().toISOString().slice(0, 10)}.json`
  if (Platform.OS === 'android') {
    let directory: Directory
    try {
      directory = await Directory.pickDirectoryAsync()
    } catch (error) {
      if (isCancel(error)) return false
      throw error
    }
    directory.createFile(name, 'application/json').write(contents)
    return true
  }
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  file.write(contents)
  const { action } = await Share.share({ url: file.uri })
  return action === Share.sharedAction
}

export async function pickBackupFile(): Promise<string | null> {
  try {
    const picked = await File.pickFileAsync()
    return await (Array.isArray(picked) ? picked[0] : picked).text()
  } catch (error) {
    if (isCancel(error)) return null
    throw error
  }
}
