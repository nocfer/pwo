/**
 * Not Found — catch-all for unknown routes.
 *
 * The root Stack renders this with `headerShown: false`, so the screen draws
 * its own ScreenHeader the same way every other pushed route does. There is no
 * back chevron: a 404 reached from a cold start or a bad deep link has nothing
 * to go back to, so the one way out is the Home button.
 */

import { EmptyState, ScreenHeader } from '@/components/common'
import { Button } from '@/components/ui'
import { theme } from '@/theme/theme'
import { router, Stack } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function NotFoundScreen() {
  const goHome = () => {
    router.replace('/')
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
        <ScreenHeader title="Not found" showBackButton={false} />
        <View style={styles.content}>
          <EmptyState
            icon="compass-outline"
            title="This screen doesn't exist"
            description="The page you're looking for may have moved, or the link that brought you here is out of date."
          />
          <Button
            label="Go to Home"
            icon="home-outline"
            variant="primary"
            onPress={goHome}
            style={styles.homeButton}
          />
        </View>
      </SafeAreaView>
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl
  },
  homeButton: {
    alignSelf: 'center'
  }
})
