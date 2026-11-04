/**
 * Exercise model (user-managed library)
 */

export type ExerciseCategory = 'strength' | 'cardio' | 'flexibility' | 'skill'

/**
 * A photo or short video the user took of an Exercise, kept on this device
 * only (ADR-0006). `fileName` is resolved against the media folder at read
 * time — never stored as an absolute URI, which goes stale on iOS.
 */
export type ExerciseMedia = {
  kind: 'photo' | 'video'
  fileName: string
  /** Videos only. */
  durationSeconds?: number
}

export type Exercise = {
  id: string
  name: string
  category?: ExerciseCategory
  /**
   * Ionicons glyph name (e.g. "barbell", "walk", "fitness")
   * Stored as string to keep the model platform-agnostic.
   */
  icon?: string
  /** Device-only, never in a Backup; changing it leaves `updatedAt` alone. */
  media?: ExerciseMedia
  createdAt: string // ISO
  updatedAt: string // ISO
}
