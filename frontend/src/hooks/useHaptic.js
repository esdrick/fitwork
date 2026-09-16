import { useCallback } from 'react'

export function useHaptic() {
  const triggerHaptic = useCallback((pattern = 30) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern)
      } catch (err) {
        // Silently ignore if vibration permission or hardware unavailable
      }
    }
  }, [])

  const vibrateTap = useCallback(() => triggerHaptic(20), [triggerHaptic])
  const vibrateSuccess = useCallback(() => triggerHaptic([35, 30, 45]), [triggerHaptic])
  const vibrateTimerComplete = useCallback(() => triggerHaptic([150, 80, 200, 80, 300]), [triggerHaptic])
  const vibrateWarning = useCallback(() => triggerHaptic([100, 50, 100]), [triggerHaptic])

  return {
    triggerHaptic,
    vibrateTap,
    vibrateSuccess,
    vibrateTimerComplete,
    vibrateWarning
  }
}
