import { useLocalStoreState } from '@/context/RepositoryContext'
import { sweepMediaFiles } from '@/lib/exerciseMedia'
import { deleteMediaFileNamed, listMediaFiles } from '@/lib/mediaFiles'
import { useEffect } from 'react'

// Listed once, when the app's code loads: before any form can open, so a photo
// picked on a form (written before Save references it) is never in it. Every
// listed file is from an earlier run, and one no Exercise references is left
// over from a crash or a failed delete.
// ponytail: a dev fast refresh of this file lists again mid-session and could
// sweep an open form's photo; a full reload closes the form anyway.
const filesAtLaunch = listMediaFiles()

/**
 * Deletes the Media files no Exercise references, once the LocalStore is open.
 * Renders nothing and never holds up a screen.
 */
export function MediaSweep() {
  const state = useLocalStoreState()
  useEffect(() => {
    if (state.status !== 'ready' || !filesAtLaunch.length) return
    sweepMediaFiles(
      state.repositories.exercises,
      filesAtLaunch,
      deleteMediaFileNamed
    ).catch(error => console.error('[Media] sweep failed', error))
  }, [state])
  return null
}
