'use client'

import { useState, useEffect, useCallback } from 'react'
import { Play, Pause, X, CheckCircle2, ArrowUpRight } from 'lucide-react'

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
    const entries = 'routineId' in parsed ? [parsed] : Object.values(parsed)
    const todayKey = new Date().toDateString()
    if (!('routineId' in parsed) && parsed[todayKey]?.routineId) {
      return parsed[todayKey]
    }
    const valid = entries.filter(p => p && p.routineId)
    if (valid.length === 0) return null
    valid.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
    return valid[0]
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

export default function GlobalWorkoutFloatingWidget({ isWorkoutActive, currentPage, onResumeWorkout }) {
  const [restState, setRestState] = useState(null)
  const [inProgress, setInProgress] = useState(null)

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
        setRestState(prev => (prev ? { ...prev, remainingSeconds: left } : null))
      }
    }, 500)
    return () => clearInterval(id)
  }, [isWorkoutActive, restState?.isRunning, restState?.endTime])

  // Don't duplicate while inside active workout execution or fullscreen coach chat
  if (isWorkoutActive || currentPage === 'coach') return null

  // 1. Active rest timer persists across all screens
  if (restState && restState.remainingSeconds > 0) {
    const secs = restState.remainingSeconds
    const total = restState.totalSeconds || 60
    const pct = Math.min(100, Math.max(0, (secs / total) * 100))

    const adjustRest = (delta) => {
      const nextSecs = Math.max(0, secs + delta)
      if (nextSecs <= 0) {
        writeRestState(null)
        setRestState(null)
        return
      }
      const nextTotal = Math.max(total, nextSecs)
      const next = { ...restState, remainingSeconds: nextSecs, totalSeconds: nextTotal }
      writeRestState(next)
      setRestState(readRestState())
    }

    const togglePause = () => {
      const next = { ...restState, isRunning: !restState.isRunning }
      writeRestState(next)
      setRestState(readRestState())
    }

    const dismissRest = () => {
      writeRestState(null)
      setRestState(null)
    }

    return (
      <div className="ios-rest-timer-bar">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <button
            type="button"
            onClick={onResumeWorkout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              minWidth: 0,
              flex: 1,
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              textAlign: 'left',
            }}
            title="Volver al entrenamiento"
          >
            {restState.isBetweenExercises ? (
              <span className="ios-rest-badge between">
                <CheckCircle2 size={12} /> Ejercicio completado
              </span>
            ) : (
              <>
                <span className="ios-rest-badge">
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: secs <= 5 ? 'var(--red)' : 'var(--gold)',
                    flexShrink: 0,
                  }} />
                  Descanso {restState.setNumber ? `· ${restState.setNumber}/${restState.totalSets}` : ''}
                </span>
                <span style={{ color: 'var(--gray-600)', fontSize: 11 }}>·</span>
                <span style={{
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--white)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {restState.exerciseName}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            className="ios-rest-close-btn"
            onClick={dismissRest}
            aria-label="Cerrar reloj"
            title="Cerrar reloj"
          >
            <X size={14} strokeWidth={2.2} />
          </button>
        </div>

        <div
          onClick={onResumeWorkout}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', cursor: 'pointer' }}
        >
          <div style={{ flex: 1, height: '3px', background: 'var(--card-border)', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${pct}%`,
              background: secs <= 5 ? 'var(--red)' : 'var(--gold)',
              borderRadius: '999px',
              transition: 'width 0.5s linear, background 0.3s ease',
            }} />
          </div>
          <div style={{
            fontFamily: 'var(--font)',
            fontSize: '32px',
            fontWeight: 700,
            lineHeight: 1,
            color: secs <= 5 ? 'var(--red)' : 'var(--white)',
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.04em',
            flexShrink: 0,
          }}>
            {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button type="button" className="ios-rest-btn" onClick={() => adjustRest(-15)}>
            -15s
          </button>
          <button type="button" className="ios-rest-btn" onClick={() => adjustRest(30)}>
            +30s
          </button>
          <button type="button" className={`ios-rest-btn${!restState.isRunning ? ' active' : ''}`} onClick={togglePause}>
            {restState.isRunning ? <><Pause size={12} /> Pausar</> : <><Play size={12} fill="currentColor" /> Seguir</>}
          </button>
          <button type="button" className="ios-rest-btn active" onClick={onResumeWorkout}>
            <span>Entreno</span>
            <ArrowUpRight size={13} />
          </button>
        </div>
      </div>
    )
  }

  // 2. When rest timer is finished (or inactive) and a workout is in progress:
  //    sleek circular Play shortcut button in bottom-right corner
  if (inProgress) {
    return (
      <button
        type="button"
        onClick={onResumeWorkout}
        aria-label="Volver al entrenamiento en curso"
        title="Volver al entrenamiento en curso"
        style={{
          position: 'fixed',
          right: '16px',
          bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
          zIndex: 990,
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          border: 'none',
          background: 'var(--gold)',
          color: 'var(--btn-text)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.38)',
          transition: 'transform 0.15s ease, opacity 0.15s ease',
        }}
      >
        <Play size={22} fill="currentColor" style={{ marginLeft: '2px' }} />
      </button>
    )
  }

  return null
}
