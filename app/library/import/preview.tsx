/**
 * Program Import Preview Screen
 */

import { ErrorScreen, ScreenHeader } from '@/components/common'
import ProgramImportPreview from '@/components/program/ProgramImportPreview'
import { useDataActions } from '@/hooks/data'
import type { ShareableProgramData } from '@/lib/repositories/programs'
import { decodeProgramFromShare } from '@/lib/utils/programShare'
import { theme } from '@/theme/theme'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function ImportPreviewScreen() {
  const params = useLocalSearchParams()
  const actions = useDataActions()
  const [isImporting, setIsImporting] = useState(false)

  const programDataParam = params.programData as string | undefined

  if (!programDataParam) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
        <ScreenHeader title="Import program" />
        <ErrorScreen message="No program data provided." />
      </SafeAreaView>
    )
  }

  let programData: ShareableProgramData
  try {
    programData = decodeProgramFromShare(programDataParam)
  } catch (error) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
        <ScreenHeader title="Import program" />
        <ErrorScreen
          message={
            error instanceof Error
              ? error.message
              : 'Invalid program data format.'
          }
        />
      </SafeAreaView>
    )
  }

  const handleConfirm = async () => {
    setIsImporting(true)
    try {
      await actions.importProgram(programData)

      // Navigate back to library
      router.replace('/(tabs)/library')
    } catch (error) {
      Alert.alert(
        'Import Failed',
        error instanceof Error ? error.message : 'Could not import program.'
      )
      setIsImporting(false)
    }
  }

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back()
    } else {
      router.replace('/library/scan')
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      <ScreenHeader title="Import program" onBack={handleBack} />
      <ProgramImportPreview
        programData={programData}
        onConfirm={handleConfirm}
        onCancel={handleBack}
        isImporting={isImporting}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background
  }
})
