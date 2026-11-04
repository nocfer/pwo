import { describe, expect, it, vi } from 'vitest'

import { MediaField } from '@/components/data/forms/MediaField'
import {
  findByAccessibilityLabel,
  findByType,
  type MockNode
} from '@/__tests__/helpers/mockNodeTraversal'

const files = vi.hoisted(() => ({
  pickMedia: vi.fn(),
  importMedia: vi.fn()
}))

vi.mock('react', async importOriginal => ({
  ...((await importOriginal()) as object),
  useState: (initial: unknown) => [initial, vi.fn()]
}))
vi.mock('react-native', () => ({
  Linking: { openSettings: vi.fn() },
  Platform: { OS: 'ios' },
  Pressable: (props: Record<string, unknown>) => ({ type: 'Pressable', props }),
  Text: (props: Record<string, unknown>) => ({ type: 'Text', props }),
  View: (props: Record<string, unknown>) => ({ type: 'View', props }),
  StyleSheet: {
    absoluteFillObject: {},
    create: <T extends Record<string, unknown>>(styles: T): T => styles
  }
}))
vi.mock('@/components/ui', () => {
  const stub = (type: string) => (props: Record<string, unknown>) => ({
    type,
    props
  })
  return { Button: stub('Button'), ListRow: stub('ListRow'), Sheet: stub('Sheet') }
})
vi.mock('@/components/media/MediaThumbnail', () => ({
  MediaThumbnail: (props: Record<string, unknown>) => ({
    type: 'MediaThumbnail',
    props
  })
}))
vi.mock('@/lib/mediaFiles', () => files)
vi.mock('@/lib/toast', () => ({ showError: vi.fn(), showToast: vi.fn() }))

const video = { kind: 'video' as const, fileName: 'a.mov', durationSeconds: 12 }
const texts = (node: unknown) =>
  findByType(node, 'Text').map(t => t.props.children)
const button = (node: unknown) => findByType(node, 'Button')[0]
const row = (node: unknown, title: string) =>
  findByType(node, 'ListRow').find(r => r.props.title === title) as MockNode

describe('MediaField', () => {
  it('offers to add Media when there is none', () => {
    const node = MediaField({ value: undefined, onChange: vi.fn() })

    expect(texts(node)).toEqual(
      expect.arrayContaining(['No media', 'Photo or video up to 15 s'])
    )
    expect(button(node).props).toMatchObject({ label: 'Add', size: 'sm' })
  })

  it('shows a video with its length, and offers to replace or remove it', () => {
    const onChange = vi.fn()
    const node = MediaField({ value: video, onChange })

    expect(texts(node)).toContain('Video · 0:12')
    expect(button(node).props.label).toBe('Replace')
    ;(findByAccessibilityLabel(node, 'Remove media')!.props.onPress as () => void)()
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('hands over a photo taken from the sheet', async () => {
    const photo = { kind: 'photo' as const, fileName: 'b.jpg' }
    files.pickMedia.mockResolvedValue({ uri: 'file:///tmp/b.jpg' })
    files.importMedia.mockResolvedValue(photo)
    const onChange = vi.fn()
    const node = MediaField({ value: undefined, onChange })

    await (row(node, 'Take photo').props.onPress as () => Promise<void>)()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(photo))
    expect(files.pickMedia).toHaveBeenCalledWith('photo')
  })
})
