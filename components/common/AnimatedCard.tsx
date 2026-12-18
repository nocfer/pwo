import React, { useEffect, useState } from 'react'
import { Animated, ViewStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

type AnimatedCardProps = {
  children: React.ReactNode
  delay?: number
  style?: ViewStyle
}

/**
 * A wrapper component that animates its children with a fade-in and slide-up effect.
 * Starts nearly visible (opacity 0.85) to prevent white flash during tab switches.
 */
export function AnimatedCard({
  children,
  delay = 0,
  style
}: AnimatedCardProps) {
  // Animated.Value instances are stable render values, so they are held in
  // state (created once) rather than behind a ref the render body has to read.
  const [fadeAnim] = useState(() => new Animated.Value(1))
  const [slideAnim] = useState(() => new Animated.Value(0))
  const reduced = useReducedMotion()

  useEffect(() => {
    // Reduce-motion: no slide — rest fully visible and in place.
    if (reduced) {
      fadeAnim.setValue(1)
      slideAnim.setValue(0)
      return
    }
    // Start from slightly offset, already visible
    fadeAnim.setValue(0.85)
    slideAnim.setValue(6)

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250,
        delay,
        useNativeDriver: true
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        delay,
        useNativeDriver: true
      })
    ]).start()
  }, [fadeAnim, slideAnim, delay, reduced])

  return (
    <Animated.View
      style={[
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }]
        },
        style
      ]}
    >
      {children}
    </Animated.View>
  )
}

export default AnimatedCard
