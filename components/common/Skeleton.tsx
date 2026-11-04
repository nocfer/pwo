import { theme } from '@/theme/theme'
import { LinearGradient } from 'expo-linear-gradient'
import React, { useEffect, useState } from 'react'
import { Animated, StyleSheet, View, ViewStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

type SkeletonProps = {
  width?: number
  height?: number
  borderRadius?: number
  /** Stagger the shimmer start (ms) so rows ripple instead of pulsing in unison */
  delay?: number
  style?: ViewStyle
}

export function Skeleton({
  width,
  height = 20,
  borderRadius = theme.radius.sm,
  delay = 0,
  style
}: SkeletonProps) {
  const [shimmerAnim] = useState(() => new Animated.Value(0))
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    // Respect reduced-motion: show a static block, no sweeping shimmer.
    if (reducedMotion) return

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true
        })
      ])
    )
    const timer = setTimeout(() => animation.start(), delay)
    return () => {
      clearTimeout(timer)
      animation.stop()
    }
  }, [shimmerAnim, reducedMotion, delay])

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200]
  })

  return (
    <View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius
        },
        style
      ]}
    >
      {!reducedMotion && (
        <Animated.View
          style={[
            styles.shimmer,
            {
              transform: [{ translateX }]
            }
          ]}
        >
          <LinearGradient
            colors={['transparent', 'rgba(255,255,255,0.4)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.gradient}
          />
        </Animated.View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: theme.colors.skeleton,
    overflow: 'hidden'
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 200
  },
  gradient: {
    flex: 1,
    width: 200
  }
})

export default Skeleton
