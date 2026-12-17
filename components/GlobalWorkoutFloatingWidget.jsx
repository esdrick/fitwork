'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Play } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { SPRING_LIQUID, SPRING_PRESS } from '@/lib/motion'

const REST_STORAGE_KEY = 'fitwork_rest_timer'
const WORKOUT_STORAGE_KEY = 'workoutInProgress'

function readRestState() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(REST_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const totalSeconds = Number(parsed.totalSeconds) || 60
    const isRunning = Boolean(parsed.isRunning)
    let remaining = 0
    if (isRunning && parsed.endTime) {
      remaining = Math.max(0, Math.ceil((Number(parsed.endTime) - Date.now()) / 1000))
    } else {
      remaining = Math.max(0, Math.round(Number(parsed.remainingSeconds) || 0))
    }
    if (remaining <= 0) return null
    return {
      remainingSeconds: remaining,
      totalSeconds,
      isRunning,
      endTime: isRunning ? Number(parsed.endTime) : null,
      exerciseName: parsed.exerciseName || 'En curso',
      setNumber: parsed.setNumber || null,
      totalSets: parsed.totalSets || null,
      isBetweenExercises: Boolean(parsed.isBetweenExercises),
      nextExerciseName: parsed.nextExerciseName || null,
    }
  } catch {
    return null
  }
}

function writeRestState(next) {
  if (typeof window === 'undefined') return
  try {
    if (!next || next.remainingSeconds <= 0) {
      localStorage.removeItem(REST_STORAGE_KEY)
    } else {
      localStorage.setItem(REST_STORAGE_KEY, JSON.stringify({
        ...next,
        endTime: next.isRunning ? (Date.now() + next.remainingSeconds * 1000) : null,
        updatedAt: Date.now(),
      }))
    }
    window.dispatchEvent(new Event('fitwork-rest-timer-changed'))
  } catch {}
}

function readInProgressWorkout() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(WORKOUT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const todayKey = new Date().toDateString()
    if ('routineId' in parsed) {
      const refDate = parsed.targetDate || parsed.updatedAt
      if (refDate && new Date(refDate).toDateString() !== todayKey) return null
      return parsed.routineId ? parsed : null
    }
    const todayEntry = parsed[todayKey]
    return todayEntry && todayEntry.routineId ? todayEntry : null
  } catch {
    return null
  }
}

function playFinishCue() {
  try {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([180, 90, 220])
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (AudioCtx) {
      const ctx = new AudioCtx()
      const playTone = (freq, start, dur) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
        gain.gain.setValueAtTime(0.25, ctx.currentTime + start)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + start + dur)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ctx.currentTime + start)
        osc.stop(ctx.currentTime + start + dur)
      }
      playTone(587.33, 0, 0.14)
      playTone(880, 0.16, 0.22)
      setTimeout(() => { try { ctx.close() } catch {} }, 700)
    }
  } catch {}
}

function formatClock(secs) {
  const safe = Math.max(0, Math.floor(Number(secs) || 0))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export default function GlobalWorkoutFloatingWidget({ isWorkoutActive, currentPage, onResumeWorkout }) {
  const [restState, setRestState] = useState(null)
  const [inProgress, setInProgress] = useState(null)
  const [justCollapsed, setJustCollapsed] = useState(false)
  const lastClockRef = useRef('00:00')
  const prevHasRestRef = useRef(false)

  const syncAll = useCallback(() => {
    setRestState(readRestState())
    setInProgress(readInProgressWorkout())
  }, [])

  useEffect(() => {
    syncAll()
    const onRestChange = () => setRestState(readRestState())
    const onSessionChange = () => setInProgress(readInProgressWorkout())
    const onStorage = (e) => {
      if (!e.key || e.key === REST_STORAGE_KEY) onRestChange()
      if (!e.key || e.key === WORKOUT_STORAGE_KEY) onSessionChange()
    }
    window.addEventListener('fitwork-rest-timer-changed', onRestChange)
    window.addEventListener('fitwork-live-session-changed', onSessionChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('fitwork-rest-timer-changed', onRestChange)
      window.removeEventListener('fitwork-live-session-changed', onSessionChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [syncAll, currentPage, isWorkoutActive])

  // Real-time countdown while outside active workout view
  useEffect(() => {
    if (isWorkoutActive || !restState?.isRunning || !restState?.endTime) return
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((restState.endTime - Date.now()) / 1000))
      if (left <= 0) {
        clearInterval(id)
        playFinishCue()
        writeRestState(null)
        setRestState(null)
      } else {
        setRestState(prev => (prev && prev.remainingSeconds !== left ? { ...prev, remainingSeconds: left } : prev))
      }
    }, 250)
    return () => clearInterval(id)
  }, [isWorkoutActive, restState?.isRunning, restState?.endTime])

  const hasRest = Boolean(restState && restState.remainingSeconds > 0)

  if (hasRest) {
    lastClockRef.current = formatClock(restState.remainingSeconds)
  }

  // Trigger subtle settle pulse when the timer pill smoothly collapses into the Play button
  useEffect(() => {
    let timerId
    if (prevHasRestRef.current && !hasRest && inProgress) {
      setJustCollapsed(true)
      timerId = setTimeout(() => setJustCollapsed(false), 650)
    }
    prevHasRestRef.current = hasRest
    return () => {
      if (timerId) clearTimeout(timerId)
    }
  }, [hasRest, inProgress])

  // Don't duplicate while inside active workout execution or fullscreen coach chat
  const isVisible = !isWorkoutActive && currentPage !== 'coach' && (hasRest || Boolean(inProgress))

  const secs = hasRest ? restState.remainingSeconds : 0
  const total = hasRest ? (restState.totalSeconds || 60) : 60
  const pct = hasRest ? Math.min(100, Math.max(0, (secs / total) * 100)) : 0
  const isUrgent = hasRest && secs <= 5
  const isPaused = hasRest && !restState.isRunning
  const displayClock = hasRest ? formatClock(secs) : lastClockRef.current

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.button
          key="global-workout-fab"
          layout
          type="button"
          onClick={onResumeWorkout}
          initial={{ opacity: 0, scale: 0.72, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.72, y: 18 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.93 }}
          transition={SPRING_LIQUID}
          className={`global-workout-fab ${hasRest ? 'is-timer' : 'is-play'}${isUrgent ? ' is-urgent' : ''}${isPaused ? ' is-paused' : ''}${justCollapsed ? ' just-collapsed' : ''}`}
          aria-label={hasRest ? `Descanso ${displayClock} — Volver al entrenamiento` : 'Volver al entrenamiento en curso'}
          title={hasRest ? `Descanso ${displayClock} — Volver al entrenamiento` : 'Volver al entrenamiento en curso'}
        >
          <span className="global-workout-fab-icon" aria-hidden={hasRest}>
            <Play size={27} fill="currentColor" strokeWidth={2} />
          </span>

          <span className="global-workout-fab-timer" aria-hidden={!hasRest}>
            <span className="global-workout-fab-digits">{displayClock}</span>
            <span className="global-workout-fab-progress">
              <motion.span
                className="global-workout-fab-progress-fill"
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={SPRING_PRESS}
              />
            </span>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
