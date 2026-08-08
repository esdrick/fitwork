'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { wellnessLogService, wellnessMetricsService, MOOD_OPTIONS } from '@/services/wellness'
import {
  Dumbbell, Moon, Activity, Sun, User, LogOut, Loader2, Save, CheckCircle2,
  ArrowLeft, Lightbulb, Flame, Edit2, AlertTriangle, Info,
} from 'lucide-react'
import PullToRefresh from '@/components/PullToRefresh'

function getRecommendations(todayLog, recovery, sleepHistory) {
  const recs = []

  // Sueño de anoche
  if (todayLog?.sleep_hours) {
    if (todayLog.sleep_hours < 6) {
      recs.push({ type: 'warning', message: `Dormiste ${todayLog.sleep_hours}h anoche. Tu rendimiento puede verse afectado — considera una sesión de baja intensidad hoy.` })
    } else if (todayLog.sleep_hours >= 7 && todayLog.sleep_hours <= 9) {
      recs.push({ type: 'success', message: `Dormiste ${todayLog.sleep_hours}h. Estás bien descansado para entrenar con buena intensidad hoy.` })
    } else if (todayLog.sleep_hours > 9) {
      recs.push({ type: 'info', message: `Más de 9h de sueño puede indicar fatiga acumulada. Evalúa tu carga de entrenamiento esta semana.` })
    }
  }

  // Mood de hoy
  if (todayLog?.mood) {
    if (todayLog.mood <= 2) {
      recs.push({ type: 'warning', message: 'Tu energía está baja hoy. Escucha tu cuerpo — una caminata o sesión suave puede ser mejor que forzar un entreno pesado.' })
    } else if (todayLog.mood === 5) {
      recs.push({ type: 'success', message: '¡Te sientes excelente! Día ideal para atacar un entreno de alta intensidad o un nuevo récord personal.' })
    }
  }

  // Días consecutivos entrenando
  if (recovery?.consecutive_training_days >= 5) {
    recs.push({ type: 'warning', message: `Llevas ${recovery.consecutive_training_days} días seguidos entrenando. Un día de descanso activo (caminar, estirar) mejorará tu rendimiento a largo plazo.` })
  } else if (recovery?.consecutive_training_days >= 3) {
    recs.push({ type: 'info', message: `${recovery.consecutive_training_days} días seguidos entrenando. Mantén la hidratación y el sueño para sostener el ritmo sin caer en sobreentrenamiento.` })
  }

  // Promedio de sueño semanal
  const sleepDays = (sleepHistory || []).filter(d => d.hours !== null)
  if (sleepDays.length >= 3) {
    const avg = sleepDays.reduce((s, d) => s + d.hours, 0) / sleepDays.length
    if (avg < 6.5) {
      recs.push({ type: 'warning', message: `Tu sueño promedio esta semana es ${avg.toFixed(1)}h. Dormir menos de 7h sostenido reduce la síntesis proteica y la recuperación muscular.` })
    }
  }

  // Tendencia de mood semanal
  const moodDays = (sleepHistory || []).filter(d => d.mood !== null)
  if (moodDays.length >= 3) {
    const avgMood = moodDays.reduce((s, d) => s + d.mood, 0) / moodDays.length
    if (avgMood < 2.5) {
      recs.push({ type: 'warning', message: 'Tu estado de ánimo ha estado bajo esta semana. El sobreentrenamiento puede afectar el mood — considera reducir la carga de volumen.' })
    }
  }

  // Índice de recuperación en riesgo
  if (recovery?.status === 'riesgo') {
    recs.push({ type: 'warning', message: 'Tu índice de recuperación está en zona de riesgo. Prioriza el descanso sobre el entrenamiento hoy para evitar lesiones.' })
  }

  // Todo bien
  if (recs.length === 0 && recovery?.status === 'óptimo') {
    recs.push({ type: 'success', message: 'Todo en equilibrio. Tu recuperación, sueño y bienestar están en buen punto. ¡Sigue así!' })
  }

  return recs
}

function todayISO() {
  return new Date().toISOString().split('T')[0]
}

function lastNDays(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return d.toISOString().split('T')[0]
  })
}

function ScoreRing({ value, size = 90, color = 'var(--gold)' }) {
  const r = (size - 10) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (value / 100) * circ
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--gray-800)" strokeWidth={7} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={7}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.7s ease' }} />
    </svg>
  )
}

function MiniBar({ label, value, color = 'var(--gold)' }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--gray-400)', marginBottom: 5 }}>
        <span>{label}</span>
        <span style={{ color: 'var(--white)' }}>{Math.round(value)}%</span>
      </div>
      <div style={{ height: 5, background: 'var(--gray-800)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value}%`, background: color, borderRadius: 3, transition: 'width 0.7s ease' }} />
      </div>
    </div>
  )
}

export default function Wellness({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [sleepHours, setSleepHours] = useState('')
  const [sleepStart, setSleepStart] = useState('')
  const [sleepEnd, setSleepEnd] = useState('')
  const [mood, setMood] = useState(null)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [todayLog, setTodayLog] = useState(null)
  const [editing, setEditing] = useState(false)
  const [recovery, setRecovery] = useState(null)
  const [sleepHistory, setSleepHistory] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    try {
      const sevenDaysAgo = lastNDays(7)
      const start = sevenDaysAgo[0]
      const end = sevenDaysAgo[6]

      const [logData, recoveryData, logsRange] = await Promise.all([
        wellnessLogService.getToday(),
        wellnessMetricsService.getRecovery(),
        wellnessLogService.getRange(start, end),
      ])

      if (logData) {
        setSleepHours(logData.sleep_hours ?? '')
        setSleepStart(logData.sleep_start ?? '')
        setSleepEnd(logData.sleep_end ?? '')
        setMood(logData.mood ?? null)
        setNotes(logData.notes ?? '')
        setTodayLog(logData)
      }
      setRecovery(recoveryData)

      // Armar historial por día (puede haber días sin log)
      const logByDate = Object.fromEntries((logsRange || []).map(l => [l.date, l]))
      setSleepHistory(sevenDaysAgo.map(date => ({
        date,
        label: new Date(date + 'T12:00:00').toLocaleDateString('es', { weekday: 'short' }),
        hours: logByDate[date]?.sleep_hours ?? null,
        mood: logByDate[date]?.mood ?? null,
      })))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const calcSleepHours = (start, end) => {
    if (!start || !end) return
    const [sh, sm] = start.split(':').map(Number)
    const [eh, em] = end.split(':').map(Number)
    let minutes = (eh * 60 + em) - (sh * 60 + sm)
    if (minutes <= 0) minutes += 24 * 60
    setSleepHours((minutes / 60).toFixed(1))
  }

  const handleSave = async () => {
    if (!sleepHours && !mood) return
    setSaving(true)
    try {
      const payload = {
        date: todayISO(),
        sleep_hours: sleepHours !== '' ? parseFloat(sleepHours) : null,
        sleep_start: sleepStart || null,
        sleep_end: sleepEnd || null,
        mood: mood ?? null,
        notes: notes || null,
      }
      const log = await wellnessLogService.upsert(payload)
      setTodayLog(log)
      setEditing(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      const recoveryData = await wellnessMetricsService.getRecovery()
      setRecovery(recoveryData)
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  const recoveryColor =
    recovery?.status === 'óptimo' ? 'var(--green)' :
    recovery?.status === 'moderado' ? 'var(--gold)' :
    'var(--red)'

  const maxSleep = Math.max(...sleepHistory.map(d => d.hours || 0), 8)
  const moodEmoji = MOOD_OPTIONS.reduce((acc, o) => ({ ...acc, [o.value]: o.emoji }), {})

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button onClick={() => navigateTo('dashboard')} className="icon-btn" title="Volver">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Dumbbell className="w-8 h-8" style={{ color: 'var(--gold)' }} />
          <span className="app-logo-text">FITWORK</span>
        </div>
        <div className="app-header-actions">
          <button onClick={() => navigateTo('workouts')} className="icon-btn hide-mobile" title="Entrenamientos">
            <Activity className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer', border: 'none' }}>
            <User className="w-4 h-4" />
            <span className="hidden sm:inline">{user?.username}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={loadAll}>
      <main className="main-container">

        <div className="mb-8">
          <h1 className="page-title">BIENESTAR</h1>
          <p className="page-subtitle">Sueño, mood y recuperación diaria</p>
        </div>

        {/* CHECK-IN */}
        {todayLog && !editing ? (
          /* ── Vista resumen (ya registrado) ── */
          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div className="card-title" style={{ margin: 0 }}>
                <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--green)' }} />
                Check-in de hoy registrado
              </div>
              <button onClick={() => setEditing(true)} className="icon-btn" title="Editar">
                <Edit2 className="w-4 h-4" />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              {/* Sueño */}
              {todayLog.sleep_hours && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 42, color: 'var(--gold)', lineHeight: 1 }}>
                    {todayLog.sleep_hours}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 1 }}>
                    horas
                  </div>
                  {todayLog.sleep_start && todayLog.sleep_end && (
                    <div style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 4 }}>
                      {todayLog.sleep_start} → {todayLog.sleep_end}
                    </div>
                  )}
                </div>
              )}

              {/* Separador */}
              {todayLog.sleep_hours && todayLog.mood && (
                <div style={{ width: 1, height: 56, background: 'var(--gray-800)' }} />
              )}

              {/* Mood */}
              {todayLog.mood && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 40, lineHeight: 1 }}>
                    {MOOD_OPTIONS.find(o => o.value === todayLog.mood)?.emoji}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>
                    {MOOD_OPTIONS.find(o => o.value === todayLog.mood)?.label}
                  </div>
                </div>
              )}
            </div>

            {todayLog.notes && (
              <div style={{
                marginTop: 16, padding: '10px 12px',
                background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)',
                fontSize: 13, color: 'var(--gray-300)', fontStyle: 'italic',
              }}>
                "{todayLog.notes}"
              </div>
            )}
          </div>
        ) : (
          /* ── Formulario ── */
          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div className="card-title" style={{ margin: 0 }}>
                <Moon className="w-5 h-5" />
                ¿Cómo fue tu noche?
              </div>
              {editing && (
                <button onClick={() => setEditing(false)} className="icon-btn" title="Cancelar">
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className="label" style={{ display: 'block', marginBottom: 8 }}>Horas de sueño</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <input
                  type="range" min={0} max={12} step={0.5}
                  value={sleepHours === '' ? 0 : sleepHours}
                  onChange={e => setSleepHours(e.target.value)}
                  style={{ flex: 1, accentColor: 'var(--gold)' }}
                />
                <span style={{
                  minWidth: 44, textAlign: 'center',
                  fontFamily: 'var(--font-display)', fontSize: 22,
                  color: sleepHours ? 'var(--gold)' : 'var(--gray-500)',
                }}>
                  {sleepHours !== '' ? `${parseFloat(sleepHours)}h` : '—'}
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div>
                <label className="label" style={{ display: 'block', marginBottom: 6 }}>Me acosté (opcional)</label>
                <input type="time" className="input" value={sleepStart}
                  onChange={e => { setSleepStart(e.target.value); calcSleepHours(e.target.value, sleepEnd) }} />
              </div>
              <div>
                <label className="label" style={{ display: 'block', marginBottom: 6 }}>Me levanté (opcional)</label>
                <input type="time" className="input" value={sleepEnd}
                  onChange={e => { setSleepEnd(e.target.value); calcSleepHours(sleepStart, e.target.value) }} />
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className="label" style={{ display: 'block', marginBottom: 10 }}>¿Cómo te sientes hoy?</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {MOOD_OPTIONS.map(opt => (
                  <button key={opt.value} onClick={() => setMood(mood === opt.value ? null : opt.value)}
                    title={opt.label}
                    style={{
                      flex: 1, padding: '10px 4px', borderRadius: 'var(--radius-sm)',
                      border: mood === opt.value ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
                      background: mood === opt.value ? 'rgba(200,169,110,0.12)' : 'var(--gray-800)',
                      cursor: 'pointer', fontSize: 24, lineHeight: 1,
                      transition: 'all var(--transition)',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    }}>
                    {opt.emoji}
                    <span style={{ fontSize: 9, color: mood === opt.value ? 'var(--gold)' : 'var(--gray-500)', fontFamily: 'var(--font-body)' }}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className="label" style={{ display: 'block', marginBottom: 6 }}>Notas (opcional)</label>
              <textarea className="input" rows={2} placeholder="¿Algo relevante del día?"
                value={notes} onChange={e => setNotes(e.target.value)} style={{ resize: 'none' }} />
            </div>

            <button className="btn" style={{ width: '100%' }} onClick={handleSave}
              disabled={saving || (!sleepHours && !mood)}>
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Guardando...</>
              ) : saved ? (
                <><CheckCircle2 className="w-4 h-4" /> Guardado</>
              ) : (
                <><Save className="w-4 h-4" /> {editing ? 'Actualizar check-in' : 'Guardar check-in'}</>
              )}
            </button>
          </div>
        )}

        {/* RECOMENDACIONES */}
        {!loading && (() => {
          const recs = getRecommendations(todayLog, recovery, sleepHistory)
          if (!recs.length) return null
          return (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title">
                <Lightbulb className="w-5 h-5" />
                Recomendaciones
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recs.map((rec, i) => {
                  const color = rec.type === 'success' ? 'var(--green)' : rec.type === 'warning' ? 'var(--red)' : 'var(--gold)'
                  const Icon = rec.type === 'success' ? CheckCircle2 : rec.type === 'warning' ? AlertTriangle : Info
                  return (
                    <div key={i} style={{
                      display: 'flex', gap: 10, padding: '12px 14px',
                      background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)',
                      borderLeft: `3px solid ${color}`,
                    }}>
                      <Icon className="w-4 h-4" style={{ color, flexShrink: 0, marginTop: 1 }} />
                      <span style={{ fontSize: 13, color: 'var(--gray-300)', lineHeight: 1.6 }}>{rec.message}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--gold)' }} />
          </div>
        ) : recovery && (
          <>
            {/* RECUPERACIÓN */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title">
                <Activity className="w-5 h-5" />
                Índice de recuperación
              </div>

              {/* Anillo + status + días consecutivos */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
                <div style={{ position: 'relative', width: 90, height: 90, flexShrink: 0 }}>
                  <ScoreRing value={recovery.index} color={recoveryColor} />
                  <div style={{
                    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontFamily: 'var(--font-display)', fontSize: 26,
                    color: recoveryColor,
                  }}>
                    {Math.round(recovery.index)}
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <span style={{
                    display: 'inline-block', padding: '3px 12px', borderRadius: 20,
                    fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1,
                    background: recovery.status === 'óptimo' ? 'rgba(39,174,96,0.15)' :
                                recovery.status === 'moderado' ? 'rgba(200,169,110,0.15)' :
                                'rgba(192,57,43,0.15)',
                    color: recoveryColor, border: `1px solid ${recoveryColor}`, marginBottom: 10,
                  }}>
                    {recovery.status}
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                      Descanso: <span style={{ color: 'var(--white)' }}>{recovery.rest_days_last_7} días</span>
                    </div>
                    {recovery.avg_sleep_hours && (
                      <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                        Sueño: <span style={{ color: 'var(--white)' }}>{recovery.avg_sleep_hours}h prom.</span>
                      </div>
                    )}
                    {recovery.avg_mood && (
                      <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                        Mood: <span style={{ color: 'var(--white)' }}>{recovery.avg_mood}/5</span>
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                      Volumen: <span style={{ color: 'var(--white)' }}>{recovery.weekly_volume_kg.toLocaleString()} kg</span>
                    </div>
                    {recovery.consecutive_training_days > 1 && (
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Flame className="w-3 h-3" style={{ color: 'var(--gold)' }} />
                        <span style={{ color: 'var(--white)' }}>{recovery.consecutive_training_days} días seguidos</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Desglose del índice */}
              {recovery.breakdown && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                    Desglose del índice
                  </div>
                  <MiniBar label="Descanso (40%)" value={recovery.breakdown.rest}
                    color={recovery.breakdown.rest >= 70 ? 'var(--green)' : recovery.breakdown.rest >= 45 ? 'var(--gold)' : 'var(--red)'} />
                  <MiniBar label="Sueño (35%)" value={recovery.breakdown.sleep}
                    color={recovery.breakdown.sleep >= 70 ? 'var(--green)' : recovery.breakdown.sleep >= 45 ? 'var(--gold)' : 'var(--red)'} />
                  <MiniBar label="Mood (25%)" value={recovery.breakdown.mood}
                    color={recovery.breakdown.mood >= 70 ? 'var(--green)' : recovery.breakdown.mood >= 45 ? 'var(--gold)' : 'var(--red)'} />
                </div>
              )}

              {/* Tip */}
              {recovery.tip && (
                <div style={{
                  display: 'flex', gap: 10, padding: '12px 14px',
                  background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)',
                  borderLeft: `3px solid ${recoveryColor}`,
                }}>
                  <Lightbulb className="w-4 h-4" style={{ color: recoveryColor, flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontSize: 13, color: 'var(--gray-300)', lineHeight: 1.5 }}>{recovery.tip}</span>
                </div>
              )}
            </div>

            {/* HISTORIAL DE SUEÑO */}
            {sleepHistory.some(d => d.hours !== null) && (
              <div className="card">
                <div className="card-title">
                  <Moon className="w-5 h-5" />
                  Sueño últimos 7 días
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80, marginBottom: 8 }}>
                  {sleepHistory.map((day, i) => {
                    const isToday = i === sleepHistory.length - 1
                    const pct = day.hours ? (day.hours / maxSleep) * 100 : 0
                    const barColor = day.hours >= 7 ? 'var(--green)' : day.hours >= 5 ? 'var(--gold)' : day.hours ? 'var(--red)' : 'var(--gray-800)'
                    return (
                      <div key={day.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: 9, color: 'var(--gray-500)' }}>
                          {day.hours ? `${day.hours}h` : ''}
                        </span>
                        <div style={{ width: '100%', height: `${Math.max(pct, day.hours ? 6 : 0)}%`, background: barColor, borderRadius: '3px 3px 0 0', transition: 'height 0.6s ease', opacity: isToday ? 1 : 0.75 }} />
                      </div>
                    )
                  })}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {sleepHistory.map((day, i) => {
                    const isToday = i === sleepHistory.length - 1
                    return (
                      <div key={day.date} style={{ flex: 1, textAlign: 'center' }}>
                        <div style={{ fontSize: 10, color: isToday ? 'var(--gold)' : 'var(--gray-500)', fontWeight: isToday ? 600 : 400 }}>
                          {day.label}
                        </div>
                        {day.mood && (
                          <div style={{ fontSize: 12, marginTop: 2 }}>{moodEmoji[day.mood]}</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </>
        )}

      </main>
      </PullToRefresh>
    </div>
  )
}
