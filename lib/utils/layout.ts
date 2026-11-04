/**
 * Absolute edge-to-edge positioning as a plain object, for spreading into
 * `StyleSheet.create`. RN 0.85 removed the `StyleSheet.absoluteFillObject`
 * constant; `StyleSheet.absoluteFill` (a registered style id) only works as a
 * `style` prop, not as a spread.
 */
export const absoluteFill = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0
} as const
