import { absoluteFill } from '@/lib/utils/layout'
import { haptics } from '@/lib/haptics'
import { theme } from '@/theme/theme'
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Dimensions, StyleSheet, Text, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import ConfettiCannon from 'react-native-confetti-cannon'

type ConfettiCelebrationProps = {
  show: boolean
  onComplete?: () => void
  message?: string
  subMessage?: string
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

const CELEBRATION_EXTRA_COLORS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3']

const CONFETTI_COLORS = [
  theme.colors.primary,
  theme.colors.success,
  theme.colors.warning,
  ...CELEBRATION_EXTRA_COLORS
]

export function ConfettiCelebration({
  show,
  onComplete,
  message = 'Amazing! 🎉',
  subMessage = 'You crushed it!'
}: ConfettiCelebrationProps) {
  const [isVisible, setIsVisible] = useState(false)
  const fadeAnim = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(0.8)).current
  const reduced = useReducedMotion()

  useEffect(() => {
    if (show) {
      setIsVisible(true)

      // Trigger haptics (fires regardless of reduce-motion)
      haptics.celebration()

      // Animate message in. Under reduce-motion: fade only, no scale spring
      // (and the confetti cannons below are skipped entirely).
      if (reduced) {
        scaleAnim.setValue(1)
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true
        }).start()
      } else {
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 100,
            useNativeDriver: true
          })
        ]).start()
      }

      // Auto-hide after delay
      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true
        }).start(() => {
          setIsVisible(false)
          onComplete?.()
        })
      }, 3000)

      return () => clearTimeout(timer)
    } else {
      fadeAnim.setValue(0)
      scaleAnim.setValue(0.8)
      setIsVisible(false)
    }
  }, [show, fadeAnim, scaleAnim, onComplete, reduced])

  if (!isVisible) return null

  return (
    <View style={[styles.container, { pointerEvents: 'none' }]}>
      {/* Confetti cannons from both sides — skipped under reduce-motion. */}
      {!reduced && (
        <>
          <ConfettiCannon
            count={80}
            origin={{ x: 0, y: SCREEN_HEIGHT * 0.3 }}
            autoStart={true}
            fadeOut={true}
            fallSpeed={3000}
            explosionSpeed={400}
            colors={CONFETTI_COLORS}
          />
          <ConfettiCannon
            count={80}
            origin={{ x: SCREEN_WIDTH, y: SCREEN_HEIGHT * 0.3 }}
            autoStart={true}
            fadeOut={true}
            fallSpeed={3000}
            explosionSpeed={400}
            colors={CONFETTI_COLORS}
          />
        </>
      )}

      {/* Celebration message */}
      <Animated.View
        style={[
          styles.messageContainer,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }]
          }
        ]}
      >
        <Text style={styles.message}>{message}</Text>
        <Text style={styles.subMessage}>{subMessage}</Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    ...absoluteFill,
    zIndex: 1000,
    justifyContent: 'center',
    alignItems: 'center'
  },
  messageContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.xl,
    paddingVertical: theme.spacing.xl,
    paddingHorizontal: theme.spacing.xxl,
    alignItems: 'center'
  },
  message: {
    ...theme.typography.h1,
    color: theme.colors.text,
    marginBottom: theme.spacing.xs
  },
  subMessage: {
    ...theme.typography.body,
    color: theme.colors.muted
  }
})

export default ConfettiCelebration
