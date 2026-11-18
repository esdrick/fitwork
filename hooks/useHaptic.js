import { useCallback } from 'react'

// Shared AudioContext for iOS haptic audio pulses & alerts
let sharedAudioCtx = null
let suspendTimeout = null

function scheduleSuspend() {
  if (typeof window === 'undefined') return
  clearTimeout(suspendTimeout)
  suspendTimeout = setTimeout(() => {
    if (sharedAudioCtx && sharedAudioCtx.state === 'running') {
      sharedAudioCtx.suspend().catch(() => {})
    }
  }, 2000)
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  if (!sharedAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (AudioCtx) {
      sharedAudioCtx = new AudioCtx()
    }
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {})
  }
  scheduleSuspend()
  return sharedAudioCtx
}

// iOS audio impulse that produces a tactile click feel through iPhone speakers/chassis
function playIosHapticClick(type = 'medium') {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    const freq = type === 'light' ? 90 : type === 'heavy' ? 45 : 65
    const duration = type === 'light' ? 0.015 : type === 'heavy' ? 0.035 : 0.025

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    gain.gain.setValueAtTime(0.4, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + duration)
    scheduleSuspend()
  } catch (e) {
    // Ignore audio errors
  }
}

export function useHaptic() {
  const triggerHaptic = useCallback((pattern = 30, iosType = 'medium') => {
    // 1. Android & Web Standard Vibration API
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern)
        return
      } catch (err) {}
    }

    // 2. iOS Fallback: Audio-Haptic Resonance Click
    playIosHapticClick(iosType)
  }, [])

  const vibrateTap = useCallback(() => triggerHaptic(20, 'light'), [triggerHaptic])
  const vibrateSuccess = useCallback(() => {
    triggerHaptic([35, 30, 45], 'medium')
    // Double pulse for success on iOS
    setTimeout(() => playIosHapticClick('heavy'), 80)
  }, [triggerHaptic])

  const vibrateTimerComplete = useCallback(() => {
    triggerHaptic([150, 80, 200, 80, 300], 'heavy')
    // Triple pulse on iOS
    setTimeout(() => playIosHapticClick('heavy'), 120)
    setTimeout(() => playIosHapticClick('heavy'), 260)
  }, [triggerHaptic])

  const vibrateWarning = useCallback(() => triggerHaptic([100, 50, 100], 'heavy'), [triggerHaptic])

  const unlockAudio = useCallback(() => {
    getAudioContext()
  }, [])

  return {
    triggerHaptic,
    vibrateTap,
    vibrateSuccess,
    vibrateTimerComplete,
    vibrateWarning,
    unlockAudio
  }
}
