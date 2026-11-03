/** The web version of `backupFile.ts`: a download, and a file input. */

export async function saveBackupFile(contents: string): Promise<boolean> {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([contents], { type: 'application/json' })
  )
  link.download = `pwo-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 0)
  return true
}

export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) file.text().then(resolve, reject)
      else resolve(null)
    }
    input.oncancel = () => resolve(null)
    input.click()
  })
}
