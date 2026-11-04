import { describe, expect, it, vi } from 'vitest'

import { MediaThumbnail } from '@/components/media/MediaThumbnail'
import {
  findByAccessibilityLabel,
  findByType
} from '@/__tests__/helpers/mockNodeTraversal'

const reduced = vi.hoisted(() => ({ motion: false }))

vi.mock('react', async importOriginal => ({
  ...((await importOriginal()) as object),
  useState: (initial: unknown) => [initial, vi.fn()]
}))
vi.mock('react-native-reanimated', () => ({
  useReducedMotion: () => reduced.motion
}))
vi.mock('react-native', () => ({
  Pressable: (props: Record<string, unknown>) => ({ type: 'Pressable', props }),
  View: (props: Record<string, unknown>) => ({ type: 'View', props }),
  StyleSheet: {
    absoluteFill: {},
    create: <T extends Record<string, unknown>>(styles: T): T => styles
  }
}))
vi.mock('expo-image', () => ({
  Image: (props: Record<string, unknown>) => ({ type: 'Image', props })
}))
vi.mock('@/lib/mediaFiles', () => ({
  mediaUri: (fileName: string) => `file:///media/${fileName}`
}))
vi.mock('@/components/media/MediaViewer', () => ({
  MediaViewer: (props: Record<string, unknown>) => ({
    type: 'MediaViewer',
    props
  })
}))

const video = { kind: 'video' as const, fileName: 'a.mov', durationSeconds: 12 }

describe('MediaThumbnail', () => {
  it("shows a video's JPEG thumbnail with a play badge", () => {
    const node = MediaThumbnail({ media: video })

    const [image] = findByType(node, 'Image')
    expect(image.props.source).toEqual({ uri: 'file:///media/a.jpg' })
    expect(findByType(node, 'Icon')[0].props.name).toBe('play')
  })

  it('extends its tap target by the hitSlop it is given', () => {
    const node = MediaThumbnail({ media: video, hitSlop: 4 })

    expect(findByAccessibilityLabel(node, 'Open video')!.props.hitSlop).toBe(4)
  })

  it('snaps the image in under reduced motion', () => {
    reduced.motion = true
    const node = MediaThumbnail({ media: video })
    reduced.motion = false

    expect(findByType(node, 'Image')[0].props.transition).toBe(0)
  })
})
