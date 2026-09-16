import { useState, useRef, useCallback, useEffect } from 'react'

export function useWakeLock() {
  const [isLocked, setIsLocked] = useState(false)
  const wakeLockRef = useRef(null)
  const requestedRef = useRef(false)

  const requestWakeLock = useCallback(async () => {
    requestedRef.current = true
    if ('wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen')
        setIsLocked(true)

        wakeLockRef.current.addEventListener('release', () => {
          setIsLocked(false)
        })
      } catch (err) {
        console.warn('Screen Wake Lock Error:', err)
        setIsLocked(false)
      }
    }
  }, [])

  const releaseWakeLock = useCallback(async () => {
    requestedRef.current = false
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release()
      } catch (err) {
        console.warn('Wake Lock Release Error:', err)
      } finally {
        wakeLockRef.current = null
        setIsLocked(false)
      }
    }
  }, [])

  // Re-acquire lock if tab becomes visible again and lock was active
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (requestedRef.current && document.visibilityState === 'visible' && !wakeLockRef.current) {
        await requestWakeLock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [requestWakeLock])

  return { isLocked, requestWakeLock, releaseWakeLock }
}
