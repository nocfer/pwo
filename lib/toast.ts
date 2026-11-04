import Toast from 'react-native-toast-message'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ShowToastOptions {
  type: ToastType
  text1: string
  text2?: string
  visibilityTime?: number
  /** Runs when the toast is tapped, which also dismisses it. */
  onPress?: () => void
}

/**
 * Show a toast notification
 */
export function showToast(options: ShowToastOptions) {
  const { type, text1, text2, visibilityTime, onPress } = options

  Toast.show({
    type,
    text1,
    text2,
    visibilityTime: visibilityTime || (type === 'error' ? 5000 : 3000),
    position: 'top',
    topOffset: 60,
    onPress: onPress
      ? () => {
          Toast.hide()
          onPress()
        }
      : undefined
  })
}

/**
 * Show a success toast
 */
export function showSuccess(message: string, details?: string) {
  showToast({
    type: 'success',
    text1: message,
    text2: details
  })
}

/**
 * Show an error toast
 */
export function showError(message: string, details?: string) {
  showToast({
    type: 'error',
    text1: message,
    text2: details,
    visibilityTime: 5000
  })
}
