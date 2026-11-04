import {
  TAB_CONFIG,
  TabIconAnimator
} from '@/components/common/TabIconAnimator'
import { ActiveWorkoutBar } from '@/components/workout/ActiveWorkoutBar'
import { haptics } from '@/lib/haptics'
import { theme } from '@/theme/theme'
// SDK 56's expo-router vendors its own React Navigation fork, so the tab bar
// must come from there — the standalone @react-navigation/bottom-tabs is a
// different copy and its prop types no longer match. Ticket 06 deletes this
// custom bar entirely in favour of native tabs.
import { BottomTabBar } from 'expo-router/build/react-navigation/bottom-tabs'
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types'
import { Tabs } from 'expo-router'
import { Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const tabPressListener = { tabPress: () => haptics.tabSwitch() }

// The iOS bar is 84pt because it already folds in the 34pt home-indicator
// strip, so iOS never needs extra room. Android draws edge to edge, so the bar
// has to grow by whatever the system reserves at the bottom (48dp in 3-button
// mode, ~24dp in gesture mode) — otherwise the labels sit under the nav bar and
// the system buttons steal the taps.
const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 84 : 60
const TAB_BAR_PADDING_BOTTOM =
  Platform.OS === 'ios' ? theme.spacing.xl : theme.spacing.sm

// Custom tab bar = the global active-workout mini-bar docked directly above the
// default bottom tab bar, so it follows the user across every tab screen.
function TabBarWithActiveWorkout(props: BottomTabBarProps) {
  return (
    <View style={styles.tabBarHost} pointerEvents="box-none">
      <ActiveWorkoutBar />
      <BottomTabBar {...props} />
    </View>
  )
}

export default function TabLayout() {
  const insets = useSafeAreaInsets()
  const extraBottom = Platform.OS === 'ios' ? 0 : insets.bottom

  return (
    <Tabs
      tabBar={props => <TabBarWithActiveWorkout {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarStyle: [
          styles.tabBar,
          {
            height: TAB_BAR_HEIGHT + extraBottom,
            paddingBottom: TAB_BAR_PADDING_BOTTOM + extraBottom
          }
        ],
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarIconStyle: styles.tabBarIcon,
        sceneStyle: styles.scene
      }}
    >
      {TAB_CONFIG.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <TabIconAnimator icon={icon} color={color} focused={focused} />
            )
          }}
          listeners={tabPressListener}
        />
      ))}
    </Tabs>
  )
}

const styles = StyleSheet.create({
  tabBarHost: {
    backgroundColor: 'transparent'
  },
  tabBar: {
    backgroundColor: theme.colors.surface,
    borderTopColor: theme.colors.borderLight,
    borderTopWidth: 1,
    paddingTop: theme.spacing.xs
  },
  tabBarLabel: {
    fontFamily: theme.fonts.medium,
    fontSize: 11,
    marginTop: 2
  },
  tabBarIcon: {
    marginTop: 2
  },
  scene: {
    backgroundColor: theme.colors.background
  }
})
