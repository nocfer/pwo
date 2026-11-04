import { describe, expect, it, vi } from 'vitest'

import { MediaViewer } from '@/components/media/MediaViewer'
import { findByType } from '@/__tests__/helpers/mockNodeTraversal'

const reduced = vi.hoisted(() => ({ motion: false }))

vi.mock('react-native-reanimated', () => ({
  useReducedMotion: () => reduced.motion
}))
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 })
}))
vi.mock('react-native', () => ({
  Modal: (props: Record<string, unknown>) => ({ type: 'Modal', props }),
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
vi.mock('expo-video', () => ({
  useVideoPlayer: vi.fn(),
  VideoView: (props: Record<string, unknown>) => ({ type: 'VideoView', props })
}))
vi.mock('@/lib/mediaFiles', () => ({
  mediaUri: (fileName: string) => `file:///media/${fileName}`
}))

const photo = { kind: 'photo' as const, fileName: 'a.jpg' }
const render = (props?: Partial<Parameters<typeof MediaViewer>[0]>) =>
  MediaViewer({ media: photo, visible: true, onClose: vi.fn(), ...props })

describe('MediaViewer', () => {
  it('shows the photo full screen', () => {
    const [image] = findByType(render(), 'Image')

    expect(image.props.source).toEqual({ uri: 'file:///media/a.jpg' })
  })

  it('closes on a tap anywhere', () => {
    const onClose = vi.fn()
    const [backdrop] = findByType(render({ onClose }), 'Pressable')

    ;(backdrop.props.onPress as () => void)()

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('fades in, or snaps open under reduced motion', () => {
    expect(render().props.animationType).toBe('fade')
    reduced.motion = true
    expect(render().props.animationType).toBe('none')
    reduced.motion = false
  })
})
