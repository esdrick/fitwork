import { useEffect, useRef, useState } from 'react'
import { Trophy, Flame, Sparkles, CheckCircle2, ArrowRight, Clock, Award, X, Zap, RotateCcw } from 'lucide-react'

// ─── CANVAS CONFETTI EFFECT ──────────────────────────────────────────────────
export function ConfettiCanvas({ active = true, duration = 4000, particleCount = 70 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationFrameId
    let startTime = Date.now()

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Palette: Gold, yellow, electric gold, emerald, cyan, pure white
    const colors = ['#fdd209', '#facc15', '#e5bc00', '#ffffff', '#22c55e', '#38bdf8', '#fb923c']

    // Create particles
    const particles = Array.from({ length: particleCount }, () => ({
      x: window.innerWidth * (0.2 + Math.random() * 0.6),
      y: window.innerHeight * 0.4 + (Math.random() * 50 - 25),
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() * -12) - 6,
      gravity: 0.35 + Math.random() * 0.2,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
      size: Math.random() * 8 + 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      opacity: 1,
      shape: Math.random() > 0.4 ? 'rect' : 'circle',
      drag: 0.98
    }))

    const render = () => {
      const elapsed = Date.now() - startTime
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      let stillAlive = false

      particles.forEach(p => {
        p.x += p.vx
        p.y += p.vy
        p.vy += p.gravity
        p.vx *= p.drag
        p.rotation += p.rotationSpeed

        if (elapsed > duration - 1000) {
          p.opacity = Math.max(0, (duration - elapsed) / 1000)
        }

        if (p.opacity > 0 && p.y < canvas.height + 50) {
          stillAlive = true
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate((p.rotation * Math.PI) / 180)
          ctx.globalAlpha = p.opacity
          ctx.fillStyle = p.color

          if (p.shape === 'circle') {
            ctx.beginPath()
            ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
            ctx.fill()
          } else {
            ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6)
          }
          ctx.restore()
        }
      })

      if (stillAlive && elapsed < duration) {
        animationFrameId = requestAnimationFrame(render)
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }

    animationFrameId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', resize)
    }
  }, [active, duration, particleCount])

  if (!active) return null

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 99999
      }}
    />
  )
}

// ─── MOTIVATIONAL PHRASES ────────────────────────────────────────────────────
const EXERCISE_COMPLETION_QUOTES = [
  '¡Brutal! Ejercicio liquidado. ¡A por el siguiente con todo! 🔥',
  '¡Gran trabajo! Tómate 2 min de descanso y a destruir el siguiente 🚀',
  '¡Músculos al límite! Excelente esfuerzo, recupera y sigue el ritmo 💪',
  '¡Objetivo cumplido! Respira, hidrátate y prepárate para lo que viene ⚡',
  '¡Imparable! Has superado todas las series con actitud de élite 🏆',
  '¡Puro fuego! Dos minutos de recarga y a mantener la intensidad 💥'
]

const WORKOUT_TITLES = [
  '¡ENTRENAMIENTO COMPLETADO!',
  '¡SESIÓN CONQUISTADA, MÁQUINA!',
  '¡BRUTAL TRABAJO!',
  '¡MISIÓN CUMPLIDA!',
  '¡OBJETIVO DE ÉLITE ALCANZADO!'
]

const WORKOUT_SUBTITLES = [
  'Has dado el 100% hoy. Tu constancia es lo que marca la diferencia.',
  'Cada serie suma, cada repetición cuenta. Hoy diste un paso gigante.',
  'Músculos estimulados y objetivo cumplido. ¡A descansar y recuperar!',
  'Rendimiento superior. Tu cuerpo se fortalece día a día con este nivel.'
]

// ─── EXERCISE COMPLETION TOAST / MODAL ─────────────────────────────────────────
export function ExerciseCompletionToast({
  isOpen,
  completedExerciseName,
  nextExerciseName,
  nextExerciseInfo,
  onClose,
  onSkipRest
}) {
  const [quote, setQuote] = useState('')

  useEffect(() => {
    if (isOpen) {
      const randomQuote = EXERCISE_COMPLETION_QUOTES[Math.floor(Math.random() * EXERCISE_COMPLETION_QUOTES.length)]
      setQuote(randomQuote)
      const timer = setTimeout(() => {
        onClose?.()
      }, 7000)
      return () => clearTimeout(timer)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <>
      <ConfettiCanvas active={isOpen} duration={2500} particleCount={40} />
      <div
        className="exercise-toast-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 99990,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: 'calc(20px + env(safe-area-inset-top, 0px)) 16px 20px',
          animation: 'fadeToastIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        <div
          className="exercise-toast-card"
          onClick={e => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: '440px',
            background: 'linear-gradient(145deg, #18181c 0%, #101014 100%)',
            border: '1.5px solid var(--gold)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.7), 0 0 24px rgba(var(--gold-rgb), 0.25)',
            borderRadius: '16px',
            padding: '18px 20px',
            color: 'var(--white)',
            position: 'relative',
            animation: 'slideToastDown 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              background: 'transparent',
              border: 'none',
              color: 'var(--gray-400)',
              cursor: 'pointer',
              padding: '4px'
            }}
          >
            <X size={18} />
          </button>

          {/* Header Tag */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: 'rgba(var(--gold-rgb), 0.15)',
                color: 'var(--gold)',
                border: '1px solid rgba(var(--gold-rgb), 0.35)',
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '1px',
                padding: '3px 9px',
                borderRadius: '20px',
                textTransform: 'uppercase'
              }}
            >
              <CheckCircle2 size={13} style={{ color: 'var(--gold)' }} />
              ¡Ejercicio Completado!
            </span>
          </div>

          {/* Title & Exercise Name */}
          <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--white)', marginBottom: '4px', lineHeight: 1.3 }}>
            {completedExerciseName}
          </h3>

          <p style={{ fontSize: '13px', color: 'var(--gold)', fontWeight: 600, marginBottom: '14px', lineHeight: 1.4 }}>
            {quote}
          </p>

          {/* Next Exercise Preview */}
          {nextExerciseName ? (
            <div
              style={{
                background: 'var(--surface-subtle)',
                border: '1px solid var(--surface-subtle)',
                borderRadius: '12px',
                padding: '12px',
                marginBottom: '14px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Siguiente Ejercicio
                </span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={11} /> Descanso: 2:00 min
                </span>
              </div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--white)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Zap size={14} style={{ color: 'var(--gold)' }} />
                <span>{nextExerciseName}</span>
              </div>
              {nextExerciseInfo && (
                <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>
                  {nextExerciseInfo.sets || 3} series × {nextExerciseInfo.reps || 10} reps
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                background: 'rgba(39, 174, 96, 0.1)',
                border: '1px solid rgba(39, 174, 96, 0.25)',
                borderRadius: '12px',
                padding: '10px 12px',
                marginBottom: '14px',
                fontSize: '12px',
                color: '#4ade80',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Trophy size={14} />
              <span>¡Has completado todos los ejercicios programados de la sesión!</span>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {nextExerciseName && onSkipRest && (
              <button
                type="button"
                onClick={() => {
                  onSkipRest()
                  onClose()
                }}
                className="btn btn-secondary"
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px'
                }}
              >
                <span>Saltar descanso</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="btn"
              style={{
                flex: 1.2,
                padding: '8px 12px',
                fontSize: '12px',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <span>{nextExerciseName ? 'A por el siguiente 🔥' : 'Ver Resumen'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── WORKOUT SUMMARY & CELEBRATION MODAL ───────────────────────────────────────
export function WorkoutSummaryModal({
  isOpen,
  routineName,
  durationMinutes,
  wasDurationAdjusted = false,
  rawElapsed = null,
  totalVolumeKg,
  totalSets,
  completedSets,
  completedExercises,
  totalExercises,
  exerciseBreakdown = [],
  weekWorkoutCount = 1,
  onConfirmSave,
  onCancel,
  isSaving = false
}) {
  const [duration, setDuration] = useState(durationMinutes || 60)

  useEffect(() => {
    if (durationMinutes !== undefined && durationMinutes !== null) {
      setDuration(durationMinutes)
    }
  }, [durationMinutes, isOpen])

  if (!isOpen) return null

  return (
    <div
      className="workout-summary-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99995,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
        animation: 'fadeSummaryIn 0.25s ease'
      }}
    >
      <ConfettiCanvas active={isOpen} duration={3000} particleCount={50} />

      <div
        className="workout-summary-modal"
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '90vh',
          background: 'var(--gray-900, #111111)',
          border: '1px solid var(--gray-700, #252525)',
          borderRadius: '16px',
          padding: '24px 20px 20px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          animation: 'scaleSummaryIn 0.25s ease'
        }}
      >
        {/* Scrollable container */}
        <div style={{ overflowY: 'auto', paddingRight: '2px', display: 'flex', flexDirection: 'column' }}>
          
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'var(--gold-tint)',
                border: '1px solid var(--gold-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--gold)',
                margin: '0 auto 10px'
              }}
            >
              <Trophy size={22} />
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '28px',
                letterSpacing: '1.5px',
                color: 'var(--white)',
                lineHeight: 1.1,
                margin: '0 0 4px'
              }}
            >
              ENTRENAMIENTO COMPLETADO
            </h1>

            <div style={{ fontSize: '13px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{routineName || 'Sesión libre'}</span>
              <span>·</span>
              <span>{duration || 0} min</span>
            </div>
          </div>

          {/* Notice if session was left open or registered across days */}
          {wasDurationAdjusted && (
            <div style={{
              background: 'rgba(234, 179, 8, 0.1)',
              border: '1px solid rgba(234, 179, 8, 0.3)',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '14px',
              fontSize: '11.5px',
              color: 'var(--gold, #eab308)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              lineHeight: 1.4
            }}>
              <Clock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Ajuste automático de sesión:</strong> La rutina estuvo abierta por un período prolongado o en días desfasados. Estimamos <strong>{duration} min</strong>, pero puedes ajustarla libremente aquí abajo.
              </div>
            </div>
          )}

          {/* Metrics Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              background: 'var(--gray-800, #1a1a1a)',
              border: '1px solid var(--gray-700, #252525)',
              borderRadius: '10px',
              padding: '12px 6px',
              marginBottom: '14px',
              textAlign: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                TIEMPO
              </div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--white)' }}>
                {duration || 0} <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 500 }}>min</span>
              </div>
            </div>

            <div style={{ borderLeft: '1px solid var(--gray-700, #252525)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                VOLUMEN
              </div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--white)' }}>
                {totalVolumeKg > 0 ? totalVolumeKg.toLocaleString() : '0'} <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 500 }}>kg</span>
              </div>
            </div>

            <div style={{ borderLeft: '1px solid var(--gray-700, #252525)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                SERIES
              </div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--white)' }}>
                {completedSets} <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 500 }}>/{totalSets}</span>
              </div>
            </div>

            <div style={{ borderLeft: '1px solid var(--gray-700, #252525)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
                RACHA
              </div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--gold)' }}>
                Día {weekWorkoutCount} 🔥
              </div>
            </div>
          </div>

          {/* Duration Editor Card */}
          <div style={{
            background: 'var(--gray-800, #1a1a1a)',
            border: '1px solid var(--gray-700, #252525)',
            borderRadius: '10px',
            padding: '12px 14px',
            marginBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-300)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={13} style={{ color: 'var(--gold)' }} />
                  <span>DURACIÓN TOTAL</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '2px' }}>
                  Tiempo que duraste haciendo la rutina
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setDuration(prev => Math.max(5, (parseInt(prev, 10) || 60) - 5))}
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    background: 'var(--gray-700, #2a2a2a)',
                    border: '1px solid var(--gray-600, #3a3a3a)',
                    color: 'var(--white)',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Restar 5 minutos"
                >
                  -5
                </button>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  background: 'var(--gray-900, #111)',
                  border: '1px solid rgba(234, 179, 8, 0.4)',
                  borderRadius: '8px',
                  padding: '3px 8px',
                  gap: '4px'
                }}>
                  <input
                    type="number"
                    min="1"
                    max="480"
                    value={duration}
                    onChange={(e) => {
                      const v = e.target.value === '' ? '' : parseInt(e.target.value, 10)
                      setDuration(v)
                    }}
                    onBlur={() => {
                      if (!duration || duration < 1) setDuration(60)
                    }}
                    style={{
                      width: '44px',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--white)',
                      fontSize: '15px',
                      fontWeight: 800,
                      textAlign: 'center',
                      outline: 'none',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  />
                  <span style={{ fontSize: '11px', color: 'var(--gold)', fontWeight: 700 }}>min</span>
                </div>

                <button
                  type="button"
                  onClick={() => setDuration(prev => Math.min(360, (parseInt(prev, 10) || 0) + 5))}
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    background: 'var(--gray-700, #2a2a2a)',
                    border: '1px solid var(--gray-600, #3a3a3a)',
                    color: 'var(--white)',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title="Sumar 5 minutos"
                >
                  +5
                </button>
              </div>
            </div>

            {/* Quick chips presets */}
            <div style={{ display: 'flex', gap: '6px' }}>
              {[30, 45, 60, 75, 90, 120].map(mins => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDuration(mins)}
                  style={{
                    flex: 1,
                    padding: '4px 0',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: duration === mins ? '1px solid var(--gold)' : '1px solid var(--gray-700, #2a2a2a)',
                    background: duration === mins ? 'rgba(234, 179, 8, 0.2)' : 'var(--gray-700, #252525)',
                    color: duration === mins ? 'var(--gold)' : 'var(--gray-300)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {mins >= 60 ? `${mins / 60 === 1 ? '1' : mins / 60 === 2 ? '2' : mins + 'm'}${mins % 60 === 0 ? 'h' : ''}` : `${mins}m`}
                </button>
              ))}
            </div>
          </div>

          {/* Exercise Breakdown List */}
          {exerciseBreakdown.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  DESGLOSE DE EJERCICIOS
                </span>
                <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 600 }}>
                  {exerciseBreakdown.length} ejercicios
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {exerciseBreakdown.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'var(--gray-800, #1a1a1a)',
                      border: '1px solid var(--gray-700, #252525)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '2px' }}>
                        {item.setsCount} series {item.muscleGroup ? `· ${item.muscleGroup}` : ''}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      {item.isCardio ? (
                        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--gold)' }}>
                          {item.cardioMinutes} min
                        </span>
                      ) : item.maxWeight ? (
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--gold)' }}>
                            {item.maxWeight} kg {item.maxReps ? `× ${item.maxReps}` : ''}
                          </div>
                          {item.volume > 0 && (
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)' }}>
                              Vol: {item.volume.toLocaleString()} kg
                            </div>
                          )}
                        </div>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: '#4ade80',
                            fontSize: '12px',
                            fontWeight: 700
                          }}
                        >
                          <CheckCircle2 size={13} /> Completado
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div
          style={{
            display: 'flex',
            gap: '10px',
            paddingTop: '16px',
            marginTop: '14px',
            borderTop: '1px solid var(--gray-800, #1a1a1a)'
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="btn btn-secondary"
            style={{ flex: 1 }}
          >
            VOLVER
          </button>

          <button
            type="button"
            onClick={() => onConfirmSave(parseInt(duration, 10) || 60)}
            disabled={isSaving}
            className="btn"
            style={{ flex: 1.2 }}
          >
            {isSaving ? (
              <>
                <RotateCcw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                <span>GUARDANDO...</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={16} />
                <span>GUARDAR</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
