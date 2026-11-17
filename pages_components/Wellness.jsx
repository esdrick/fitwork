'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { wellnessLogService, wellnessMetricsService, MOOD_OPTIONS } from '@/services/wellness'
import {
  Dumbbell, Moon, Activity, Sun, User, LogOut, Loader2, Save, CheckCircle2,
  ArrowLeft, Lightbulb, Flame, Edit2, AlertTriangle, Info, Calendar,
  TrendingUp, Sparkles, Heart, Zap, Clock, ShieldCheck, BarChart3, ChevronRight, ChevronLeft, X
} from 'lucide-react'
import PullToRefresh from '@/components/PullToRefresh'
import { cacheSet, cacheGet } from '@/services/dataCache'

function getWeeklyInsights(todayLog, recovery, fullHistory = []) {
  const insights = []
  const validSleep = fullHistory.filter(d => d.hours !== null && d.hours > 0)
  const validMood = fullHistory.filter(d => d.mood !== null)

  const avgSleep = validSleep.length > 0 
    ? (validSleep.reduce((s, d) => s + d.hours, 0) / validSleep.length) 
    : 0
  const avgMood = validMood.length > 0 
    ? (validMood.reduce((s, d) => s + d.mood, 0) / validMood.length) 
    : 0

  // 1. Análisis de correlación Sueño vs Mood
  if (validSleep.length >= 3 && validMood.length >= 3) {
    const highSleepDays = fullHistory.filter(d => d.hours >= 7 && d.mood !== null)
    const lowSleepDays = fullHistory.filter(d => d.hours < 7 && d.hours !== null && d.mood !== null)

    const avgMoodHighSleep = highSleepDays.length > 0 
      ? highSleepDays.reduce((s, d) => s + d.mood, 0) / highSleepDays.length 
      : null
    const avgMoodLowSleep = lowSleepDays.length > 0 
      ? lowSleepDays.reduce((s, d) => s + d.mood, 0) / lowSleepDays.length 
      : null

    if (avgMoodHighSleep !== null && avgMoodLowSleep !== null && avgMoodHighSleep > avgMoodLowSleep) {
      const diffPct = Math.round(((avgMoodHighSleep - avgMoodLowSleep) / avgMoodLowSleep) * 100)
      insights.push({
        type: 'success',
        icon: TrendingUp,
        title: 'Correlación Sueño - Estado de Ánimo',
        message: `Tus días con 7h o más de sueño reportan un ánimo un ${diffPct > 0 ? diffPct : 20}% superior. El descanso nocturno es tu principal multiplicador de energía.`
      })
    }
  }

  // 2. Análisis del Sueño semanal
  if (avgSleep > 0) {
    if (avgSleep >= 7.5) {
      insights.push({
        type: 'success',
        icon: Sparkles,
        title: 'Recuperación del Sueño Óptima',
        message: `Promedio semanal de ${avgSleep.toFixed(1)}h. Tu sistema nervioso central y síntesis proteica están en ventana de máxima asimilación de cargas.`
      })
    } else if (avgSleep >= 6.5) {
      insights.push({
        type: 'info',
        icon: Clock,
        title: 'Sueño Estable',
        message: `Promedio de ${avgSleep.toFixed(1)}h. Buen punto base, aunque subir 30-45 minutos aceleraría la recuperación de articulaciones y tendones.`
      })
    } else {
      insights.push({
        type: 'warning',
        icon: AlertTriangle,
        title: 'Déficit de Sueño Acumulado',
        message: `Promedio de ${avgSleep.toFixed(1)}h. Dormir menos de 6.5h sostenido eleva el cortisol y frena la hipertrofia. Prioriza acostarte 45 min antes.`
      })
    }
  }

  // 3. Análisis del Estado de Ánimo
  if (avgMood > 0) {
    if (avgMood >= 4.0) {
      insights.push({
        type: 'success',
        icon: Zap,
        title: 'Moral y Motivación Alta',
        message: `Tu estado anímico promedio es ${avgMood.toFixed(1)}/5. Estás en un ciclo ideal para buscar sobrecarga progresiva o récords personales en tus sesiones.`
      })
    } else if (avgMood <= 2.5) {
      insights.push({
        type: 'warning',
        icon: Heart,
        title: 'Energía y Ánimo Reducidos',
        message: `Tu ánimo promedio es ${avgMood.toFixed(1)}/5. Podría ser signo de estrés o fatiga acumulada. Considera una descarga o añadir un día extra de descanso activo.`
      })
    }
  }

  // 4. Balance de Días de Entrenamiento vs Descanso
  if (recovery) {
    if (recovery.consecutive_training_days >= 5) {
      insights.push({
        type: 'warning',
        icon: AlertTriangle,
        title: 'Alerta de Fatiga Muscular',
        message: `Llevas ${recovery.consecutive_training_days} días seguidos entrenando sin descanso. Programa un día libre para permitir la supercompensación muscular.`
      })
    } else if (recovery.status === 'óptimo') {
      insights.push({
        type: 'success',
        icon: ShieldCheck,
        title: 'Índice de Recuperación Excelente',
        message: `Con ${recovery.rest_days_last_7} días de descanso y ${recovery.weekly_volume_kg?.toLocaleString() || 0} kg movidos esta semana, tu ratio fatiga/adaptación está en equilibrio perfecto.`
      })
    }
  }

  return insights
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

function ScoreRing({ value, size = 84, color = 'var(--gold)' }) {
  const r = (size - 10) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (Math.min(100, Math.max(0, value)) / 100) * circ
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--gray-800)" strokeWidth={6} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.7s ease' }} />
    </svg>
  )
}

function MiniBar({ label, value, color = 'var(--gold)' }) {
  return (
    <div style={{ marginBottom: 8, width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--gray-400)', marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ color: 'var(--white)', fontWeight: 700 }}>{Math.round(value)}%</span>
      </div>
      <div style={{ height: 5, background: 'var(--gray-800)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: color, borderRadius: 3, transition: 'width 0.7s ease' }} />
      </div>
    </div>
  )
}

export default function Wellness({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [activeTab, setActiveTab] = useState('today') // 'today' | 'insights' | 'history'
  const [historyRangeDays, setHistoryRangeDays] = useState(14)
  const [historyPage, setHistoryPage] = useState(1)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => todayISO())

  const [sleepHours, setSleepHours] = useState('')
  const [sleepStart, setSleepStart] = useState('')
  const [sleepEnd, setSleepEnd] = useState('')
  const [mood, setMood] = useState(null)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [todayLog, setTodayLog] = useState(() => cacheGet('wellness_today') || null)
  const [editing, setEditing] = useState(false)
  const [recovery, setRecovery] = useState(() => cacheGet('wellness_recovery') || null)
  const [fullHistory, setFullHistory] = useState(() => cacheGet('wellness_history_7') || [])
  const [loading, setLoading] = useState(() => !(cacheGet('wellness_today') || cacheGet('wellness_recovery')))

  useEffect(() => {
    if (typeof window === 'undefined') return
    const resetScroll = () => {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
    resetScroll()
    const raf = requestAnimationFrame(resetScroll)
    return () => cancelAnimationFrame(raf)
  }, [activeTab])

  useEffect(() => {
    setHistoryPage(1)
    loadAll()
  }, [historyRangeDays])

  const loadAll = async (forceSpinner = false) => {
    const effectiveDays = historyRangeDays === 'all' ? 365 : historyRangeDays
    const cToday = cacheGet('wellness_today')
    const cRec = cacheGet('wellness_recovery')
    const cHist = cacheGet('wellness_history_' + historyRangeDays)

    if (cToday) {
      setSleepHours(cToday.sleep_hours ?? '')
      setSleepStart(cToday.sleep_start ?? '')
      setSleepEnd(cToday.sleep_end ?? '')
      setMood(cToday.mood ?? null)
      setNotes(cToday.notes ?? '')
      setTodayLog(cToday)
    }
    if (cRec) setRecovery(cRec)
    if (cHist) setFullHistory(cHist)

    if (forceSpinner || (!cToday && !cRec)) {
      setLoading(true)
    }

    try {
      const days = lastNDays(effectiveDays)
      const start = days[0]
      const end = days[days.length - 1]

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
        cacheSet('wellness_today', logData)
      }
      if (recoveryData) {
        setRecovery(recoveryData)
        cacheSet('wellness_recovery', recoveryData)
      }

      const logByDate = Object.fromEntries((logsRange || []).map(l => [l.date, l]))
      const formattedHistory = days.map(date => {
        const item = logByDate[date]
        const dObj = new Date(date + 'T12:00:00')
        return {
          date,
          dayNumber: dObj.getDate(),
          label: dObj.toLocaleDateString('es', { weekday: 'short' }),
          formattedDate: dObj.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' }),
          hours: item?.sleep_hours ?? null,
          sleep_start: item?.sleep_start ?? null,
          sleep_end: item?.sleep_end ?? null,
          mood: item?.mood ?? null,
          notes: item?.notes ?? null,
          raw: item || null
        }
      })
      setFullHistory(formattedHistory)
      cacheSet('wellness_history_' + historyRangeDays, formattedHistory)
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

  const [saveError, setSaveError] = useState('')

  const handleSave = async () => {
    setSaveError('')
    if (!sleepHours && !mood) {
      setSaveError('Indica tus horas de sueño o cómo te sientes hoy.')
      return
    }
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
      try {
        const recoveryData = await wellnessMetricsService.getRecovery()
        setRecovery(recoveryData)
      } catch {}
      await loadAll()
    } catch (e) {
      console.error(e)
      setSaveError(e.response?.data?.detail || e.message || 'Error al guardar el check-in')
    } finally {
      setSaving(false)
    }
  }

  const recoveryColor =
    recovery?.status === 'óptimo' ? 'var(--green)' :
    recovery?.status === 'moderado' ? 'var(--gold)' :
    'var(--red)'

  const moodEmoji = {
    5: '😄', 4: '🙂', 3: '😐', 2: '🙁', 1: '😫',
    ...MOOD_OPTIONS.reduce((acc, o) => ({ ...acc, [o.value]: o.emoji }), {})
  }
  const moodLabels = {
    5: 'Excelente', 4: 'Bueno', 3: 'Normal', 2: 'Cansado', 1: 'Agotado',
    ...MOOD_OPTIONS.reduce((acc, o) => ({ ...acc, [o.value]: o.label }), {})
  }
  const moodToNum = (m) => {
    if (typeof m === 'number') return m
    const map = { great: 5, good: 4, neutral: 3, bad: 2, awful: 1 }
    return map[m] ?? (Number(m) || null)
  }

  // Estadísticas calculadas para la semana
  const weeklyStats = useMemo(() => {
    const last7 = fullHistory.slice(-7)
    const loggedSleep = last7.filter(d => d.hours !== null)
    const loggedMood = last7.filter(d => d.mood !== null && moodToNum(d.mood) !== null)

    const avgSleep = loggedSleep.length > 0 
      ? (loggedSleep.reduce((a, b) => a + b.hours, 0) / loggedSleep.length).toFixed(1) 
      : '—'
    
    const avgMoodNum = loggedMood.length > 0 
      ? (loggedMood.reduce((a, b) => a + moodToNum(b.mood), 0) / loggedMood.length)
      : null

    const moodDistribution = [5, 4, 3, 2, 1].map(val => {
      const count = loggedMood.filter(d => moodToNum(d.mood) === val).length
      return {
        value: val,
        emoji: moodEmoji[val],
        label: moodLabels[val],
        count,
        pct: loggedMood.length > 0 ? Math.round((count / loggedMood.length) * 100) : 0
      }
    })

    return {
      avgSleep,
      avgMood: avgMoodNum ? avgMoodNum.toFixed(1) : '—',
      loggedDaysCount: Math.max(loggedSleep.length, loggedMood.length),
      moodDistribution
    }
  }, [fullHistory])

  const maxSleep = Math.max(...fullHistory.map(d => d.hours || 0), 9)

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button onClick={() => navigateTo('dashboard')} className="icon-btn" title="Volver">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
        </div>
        <div className="app-header-actions">
          <button onClick={() => navigateTo('workouts')} className="icon-btn hide-mobile" title="Entrenamientos">
            <Activity className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{(user?.full_name || user?.username || 'Atleta').split(' ')[0]}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={loadAll}>
      <main className="main-container" style={{ boxSizing: 'border-box', width: '100%', maxWidth: '720px', margin: '0 auto', padding: '16px' }}>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
          <div>
            <p className="dash-eyebrow">BIENESTAR & READINESS</p>
            <h1 className="dash-greeting" style={{ fontSize: 'clamp(22px, 4vw, 28px)' }}>Recuperación y Autorregulación</h1>
          </div>
          {recovery && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 999, fontSize: 11, fontWeight: 700,
              background: recovery.status === 'óptimo' ? 'rgba(46,204,113,0.12)' : recovery.status === 'moderado' ? 'var(--gold-tint)' : 'rgba(231,76,60,0.15)',
              color: recoveryColor, border: `1px solid ${recoveryColor}`
            }}>
              <Activity size={13} /> Readiness {Math.round(recovery.index)}% · {recovery.status}
            </span>
          )}
        </div>

        {/* NAVEGACIÓN POR PESTAÑAS (ESTILO PILL MODERNO) */}
        <div style={{
          display: 'flex', gap: 4, marginBottom: 20, padding: 4,
          background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)',
          borderRadius: 999
        }}>
          {[
            { id: 'today', label: 'Check-in', icon: Moon },
            { id: 'insights', label: 'Análisis', icon: Lightbulb },
            { id: 'history', label: 'Historial', icon: BarChart3 },
          ].map(t => {
            const Icon = t.icon
            const active = activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  flex: 1, minWidth: 0, padding: '8px 6px', fontSize: 12, fontWeight: active ? 700 : 600,
                  borderRadius: 999, border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, whiteSpace: 'nowrap',
                  background: active ? 'var(--gold)' : 'transparent',
                  color: active ? 'var(--btn-text)' : 'var(--gray-300)',
                  transition: 'all 0.2s ease'
                }}
              >
                <Icon size={13} style={{ flexShrink: 0 }} />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>

        {/* ─── TAB 1: CHECK-IN HOY & AUTORREGULACIÓN ──────────────────────────── */}
        {activeTab === 'today' && (
          <div>
            {todayLog && !editing ? (
              /* Vista Resumen Check-in Registrado */
              <div className="card" style={{ marginBottom: 20, boxSizing: 'border-box', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div className="card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} style={{ color: 'var(--green)' }} />
                    <span>Check-in de hoy completado</span>
                  </div>
                  <button onClick={() => setEditing(true)} className="icon-btn" title="Editar registro" style={{ padding: '6px' }}>
                    <Edit2 size={16} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 16, alignItems: 'center', background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  {/* Sueño */}
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 4 }}>
                      Sueño de anoche
                    </div>
                    <div style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 30, color: 'var(--gold)', lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.5px' }}>
                      {todayLog.sleep_hours ? `${todayLog.sleep_hours}h` : '—'}
                    </div>
                    {todayLog.sleep_start && todayLog.sleep_end && (
                      <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>
                        {todayLog.sleep_start} → {todayLog.sleep_end}
                      </div>
                    )}
                  </div>

                  {/* Mood */}
                  <div style={{ textAlign: 'center', borderLeft: '1px solid var(--border-subtle)', paddingLeft: 8 }}>
                    <div style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 4 }}>
                      Estado de ánimo
                    </div>
                    <div style={{ fontSize: 32, lineHeight: 1.2 }}>
                      {todayLog.mood ? moodEmoji[todayLog.mood] : '—'}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--white)', marginTop: 2 }}>
                      {todayLog.mood ? moodLabels[todayLog.mood] : 'No registrado'}
                    </div>
                  </div>
                </div>

                {todayLog.notes && (
                  <div style={{
                    marginTop: 14, padding: '10px 14px',
                    background: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)',
                    fontSize: 13, color: 'var(--gray-300)', fontStyle: 'italic',
                    borderLeft: '2px solid var(--gold)'
                  }}>
                    "{todayLog.notes}"
                  </div>
                )}
              </div>
            ) : (
              /* Formulario de Check-in */
              <div className="card" style={{ marginBottom: 20, boxSizing: 'border-box', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div className="card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Moon size={18} style={{ color: 'var(--gold)' }} />
                    <span>{editing ? 'Editar Check-in Diario' : 'Check-in Rápido de Descanso'}</span>
                  </div>
                  {editing && (
                    <button onClick={() => setEditing(false)} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 11 }}>
                      Cancelar
                    </button>
                  )}
                </div>

                {/* Slider Horas + 1-Tap Quick Pills */}
                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label className="label" style={{ margin: 0 }}>Horas de sueño</label>
                    <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 18, color: sleepHours ? 'var(--gold)' : 'var(--gray-500)', fontVariantNumeric: 'tabular-nums' }}>
                      {sleepHours !== '' ? `${parseFloat(sleepHours)}h` : '0h'}
                    </span>
                  </div>
                  <input
                    type="range" min={0} max={12} step={0.5}
                    value={sleepHours === '' ? 0 : sleepHours}
                    onChange={e => setSleepHours(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', accentColor: 'var(--gold)', height: '6px' }}
                  />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                    {[6, 6.5, 7, 7.5, 8, 8.5, 9].map(h => {
                      const active = parseFloat(sleepHours) === h
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setSleepHours(String(h))}
                          className="quick-pill"
                          style={{
                            flex: 1, minWidth: 42, justifyContent: 'center',
                            background: active ? 'var(--gold)' : undefined,
                            color: active ? 'var(--btn-text)' : undefined,
                            borderColor: active ? 'var(--gold)' : undefined,
                            fontWeight: 700
                          }}
                        >
                          {h}h
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Inputs de Horario (Adaptables y sin desbordes) */}
                <div className="sleep-time-grid" style={{ marginBottom: 20 }}>
                  <div style={{ minWidth: 0 }}>
                    <label className="label" style={{ display: 'block', marginBottom: 6 }}>Me acosté (opcional)</label>
                    <input
                      type="time"
                      className="input"
                      value={sleepStart}
                      style={{ width: '100%', boxSizing: 'border-box' }}
                      onChange={e => { setSleepStart(e.target.value); calcSleepHours(e.target.value, sleepEnd) }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label className="label" style={{ display: 'block', marginBottom: 6 }}>Me levanté (opcional)</label>
                    <input
                      type="time"
                      className="input"
                      value={sleepEnd}
                      style={{ width: '100%', boxSizing: 'border-box' }}
                      onChange={e => { setSleepEnd(e.target.value); calcSleepHours(sleepStart, e.target.value) }}
                    />
                  </div>
                </div>

                {/* Selección de Mood (5 opciones responsivas) */}
                <div style={{ marginBottom: 20 }}>
                  <label className="label" style={{ display: 'block', marginBottom: 10 }}>¿Cómo te sientes hoy?</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, width: '100%', boxSizing: 'border-box' }}>
                    {MOOD_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setMood(mood === opt.value ? null : opt.value)}
                        title={opt.label}
                        style={{
                          minWidth: 0,
                          padding: '10px 2px',
                          borderRadius: 'var(--radius-sm)',
                          border: mood === opt.value ? '1.5px solid var(--gold)' : '1px solid var(--border-subtle)',
                          background: mood === opt.value ? 'var(--gold-tint)' : 'var(--surface-subtle)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4,
                          transition: 'all var(--transition)'
                        }}
                      >
                        <span style={{ fontSize: 22, lineHeight: 1 }}>{opt.emoji}</span>
                        <span style={{
                          fontSize: 9,
                          fontWeight: mood === opt.value ? 700 : 500,
                          color: mood === opt.value ? 'var(--gold)' : 'var(--gray-400)',
                          fontFamily: 'var(--font-body)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '100%'
                        }}>
                          {opt.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notas */}
                <div style={{ marginBottom: 20 }}>
                  <label className="label" style={{ display: 'block', marginBottom: 6 }}>Notas personales (opcional)</label>
                  <textarea
                    className="input"
                    rows={2}
                    placeholder="¿Algún dolor, estrés o algo relevante?"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    style={{ resize: 'none', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                {saveError && (
                  <div className="error" style={{ marginBottom: 12 }}>
                    <span>{saveError}</span>
                    <button type="button" onClick={() => setSaveError('')} className="error-close"><X size={14} /></button>
                  </div>
                )}

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'center', borderRadius: 999, opacity: (!sleepHours && !mood) ? 0.65 : 1 }}
                  onClick={handleSave}
                  disabled={saving}
                >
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

            {/* HERO BENTO: ÍNDICE DE RECUPERACIÓN + AUTORREGULACIÓN DE ENTRENAMIENTO */}
            {recovery && (() => {
              const score = Math.round(recovery.index || 0)
              const autoReg = score >= 75
                ? {
                    badge: '⚡ LUZ VERDE · SOBRECARGA PROGRESIVA',
                    headline: 'Día ideal para subir +2.5 kg o buscar +1 repetición (RPE 8–9)',
                    detail: 'Tu descanso y balance muscular están en zona óptima. Aprovecha esta ventana para priorizar tus levantamientos compuestos pesados.',
                    accent: 'var(--green)',
                    bg: 'rgba(46, 204, 113, 0.08)'
                  }
                : score >= 50
                ? {
                    badge: '⚖️ CARGA ESTABLE · MANTENER INTENSIDAD',
                    headline: 'Mantén tus pesos actuales y deja 2 repeticiones en recámara (RPE 7–8)',
                    detail: 'Recuperación moderada. Cumple el volumen programado hoy cuidando la técnica sin forzar el fallo muscular absoluto.',
                    accent: 'var(--gold)',
                    bg: 'rgba(var(--gold-rgb), 0.08)'
                  }
                : {
                    badge: '🛡️ DELOAD RECOMENDADO · REDUCIR FATIGA',
                    headline: 'Reduce 1 serie por ejercicio o baja 10% la carga hoy (RPE 6–7)',
                    detail: 'Se detecta fatiga acumulada o déficit de sueño. Una sesión autorregulada hoy protegerá tus articulaciones y acelerará tu supercompensación.',
                    accent: 'var(--red)',
                    bg: 'rgba(231, 76, 60, 0.08)'
                  }

              return (
                <div className="dash-section no-border">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                    <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                      <Activity size={18} style={{ color: recoveryColor }} />
                      <span>Readiness & Autorregulación de Hoy</span>
                    </div>
                    <span style={{
                      display: 'inline-block', padding: '3px 10px', borderRadius: 999,
                      fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.8,
                      background: recovery.status === 'óptimo' ? 'rgba(46,204,113,0.15)' :
                                  recovery.status === 'moderado' ? 'var(--gold-tint)' :
                                  'rgba(231,76,60,0.15)',
                      color: recoveryColor, border: `1px solid ${recoveryColor}`
                    }}>
                      Estado {recovery.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', marginBottom: 16 }}>
                    <div style={{ position: 'relative', width: 88, height: 88, flexShrink: 0, margin: '0 auto' }}>
                      <ScoreRing value={recovery.index} size={88} color={recoveryColor} />
                      <div style={{
                        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', fontFamily: 'var(--font-body)', fontWeight: 800, fontSize: 22,
                        color: recoveryColor, lineHeight: 1, fontVariantNumeric: 'tabular-nums'
                      }}>
                        <span>{score}%</span>
                        <span style={{ fontSize: 8, fontFamily: 'var(--font-body)', color: 'var(--gray-400)', fontWeight: 700, letterSpacing: 0.6, marginTop: 2 }}>SCORE</span>
                      </div>
                    </div>

                    <div style={{ flex: 1, minWidth: 210, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                      <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700 }}>Descanso (7d)</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--white)', marginTop: 2 }}>{recovery.rest_days_last_7} días libres</div>
                      </div>
                      <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700 }}>Sueño Promedio</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--gold)', marginTop: 2 }}>{recovery.avg_sleep_hours ? `${recovery.avg_sleep_hours}h` : '—'}</div>
                      </div>
                      <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700 }}>Ánimo Prom.</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--white)', marginTop: 2 }}>{recovery.avg_mood ? `${recovery.avg_mood}/5` : '—'}</div>
                      </div>
                      <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700 }}>Volumen 7d</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--white)', marginTop: 2 }}>{recovery.weekly_volume_kg?.toLocaleString() || 0} kg</div>
                      </div>
                    </div>
                  </div>

                  {/* Tarjeta de Prescripción de Autorregulación */}
                  <div style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: autoReg.bg,
                    border: `1px solid ${autoReg.accent}`,
                    marginBottom: 14
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.8, color: autoReg.accent, textTransform: 'uppercase', marginBottom: 4 }}>
                      {autoReg.badge}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--white)', marginBottom: 4 }}>
                      {autoReg.headline}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--gray-300)', lineHeight: 1.45 }}>
                      {autoReg.detail}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                      <button
                        type="button"
                        onClick={() => navigateTo('workouts')}
                        className="btn btn-sm"
                        style={{ padding: '7px 12px', fontSize: 11, fontWeight: 700, borderRadius: 999 }}
                      >
                        <Dumbbell size={13} /> Ir a Entrenar con este ajuste
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('coach')}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '7px 12px', fontSize: 11, fontWeight: 600, borderRadius: 999 }}
                      >
                        <Sparkles size={13} style={{ color: 'var(--gold)' }} /> Ajustar sesión con FitCoach IA
                      </button>
                    </div>
                  </div>

                  {recovery.breakdown && (
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                      <div style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>
                        Desglose de Factores Biométricos
                      </div>
                      <MiniBar label="Descanso & Días libres (40%)" value={recovery.breakdown.rest}
                        color={recovery.breakdown.rest >= 70 ? 'var(--green)' : recovery.breakdown.rest >= 45 ? 'var(--gold)' : 'var(--red)'} />
                      <MiniBar label="Horas de Sueño (35%)" value={recovery.breakdown.sleep}
                        color={recovery.breakdown.sleep >= 70 ? 'var(--green)' : recovery.breakdown.sleep >= 45 ? 'var(--gold)' : 'var(--red)'} />
                      <MiniBar label="Estado de Ánimo (25%)" value={recovery.breakdown.mood}
                        color={recovery.breakdown.mood >= 70 ? 'var(--green)' : recovery.breakdown.mood >= 45 ? 'var(--gold)' : 'var(--red)'} />
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        )}

        {/* ─── TAB 2: ANÁLISIS & RECOMENDACIONES SEMANALES ───────────────────── */}
        {activeTab === 'insights' && (
          <div>
            {/* Scorecard de Resumen Semanal */}
            <div className="training-kpi-strip">
              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  SUEÑO MEDIO
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--gold)' }}>
                  {weeklyStats.avgSleep} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--gray-400)' }}>h</span>
                </div>
                <div style={{ fontSize: 10, color: parseFloat(weeklyStats.avgSleep) >= 7 ? 'var(--green)' : 'var(--gold)', fontWeight: 600 }}>
                  {parseFloat(weeklyStats.avgSleep) >= 7 ? '✓ Óptimo' : '⚠ < 7h'}
                </div>
              </div>

              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  ÁNIMO MEDIO
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--white)' }}>
                  {weeklyStats.avgMood} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--gray-400)' }}>/5</span>
                </div>
                <div style={{ fontSize: 10, color: parseFloat(weeklyStats.avgMood) >= 3.8 ? 'var(--green)' : 'var(--gray-400)', fontWeight: 600 }}>
                  {parseFloat(weeklyStats.avgMood) >= 4 ? '🔥 Alto' : parseFloat(weeklyStats.avgMood) >= 3 ? 'Estable' : 'Bajo'}
                </div>
              </div>

              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  REGISTROS
                </div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--white)' }}>
                  {weeklyStats.loggedDaysCount} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--gray-400)' }}>/7</span>
                </div>
                <div style={{ fontSize: 10, color: 'var(--gold)', fontWeight: 600 }}>
                  {weeklyStats.loggedDaysCount >= 5 ? 'Constante' : 'Diario'}
                </div>
              </div>
            </div>

            {/* Distribución de Estado de Ánimo */}
            <div className="dash-section">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Heart size={16} style={{ color: 'var(--gold)' }} />
                <span>Distribución de Ánimo (Últimos 7 días)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {weeklyStats.moodDistribution.map(item => (
                  <div key={item.value} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
                    <span style={{ fontSize: 16, width: 24, textAlign: 'center' }}>{item.emoji}</span>
                    <span style={{ width: 68, color: 'var(--gray-300)', fontWeight: 600 }}>{item.label}</span>
                    <div style={{ flex: 1, height: 6, background: 'var(--surface-subtle)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${item.pct}%`, background: 'var(--gold)', borderRadius: 3 }} />
                    </div>
                    <span style={{ width: 44, textAlign: 'right', color: 'var(--gray-400)', fontWeight: 700 }}>
                      {item.count} d ({item.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recomendaciones Inteligentes Basadas en Datos */}
            <div className="dash-section no-border">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Sparkles size={16} style={{ color: 'var(--gold)' }} />
                <span>Recomendaciones Semanales del Entrenador</span>
              </div>

              {(() => {
                const insights = getWeeklyInsights(todayLog, recovery, fullHistory)
                if (!insights.length) {
                  return (
                    <div style={{ padding: '16px', textAlign: 'center', color: 'var(--gray-400)', fontSize: 13 }}>
                      Continúa registrando tus horas de sueño y estado de ánimo durante 3-4 días para generar análisis predictivos personalizados.
                    </div>
                  )
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {insights.map((item, i) => {
                      const Icon = item.icon || Lightbulb
                      const color = item.type === 'success' ? 'var(--green)' : item.type === 'warning' ? 'var(--red)' : 'var(--gold)'
                      return (
                        <div key={i} style={{
                          display: 'flex',
                          gap: 12,
                          padding: '12px 14px',
                          background: 'var(--gray-800)',
                          borderRadius: 'var(--radius-sm)',
                          borderLeft: `3px solid ${color}`
                        }}>
                          <Icon size={18} style={{ color, flexShrink: 0, marginTop: 2 }} />
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--white)', marginBottom: 2 }}>
                              {item.title}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--gray-300)', lineHeight: 1.5 }}>
                              {item.message}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}
            </div>
          </div>
        )}

        {/* ─── TAB 3: HISTORIAL MOOD & SUEÑO DÍA A DÍA ────────────────────────── */}
        {activeTab === 'history' && (() => {
          const chartSlice = fullHistory.slice(-30)
          const logsMap = Object.fromEntries(fullHistory.map(d => [d.date, d]))

          // Racha actual (días seguidos con registro desde hoy o ayer)
          let streak = 0
          const rev = fullHistory.slice().reverse()
          for (let i = 0; i < rev.length; i++) {
            const hasEntry = rev[i].mood !== null || (rev[i].hours !== null && rev[i].hours > 0)
            if (hasEntry) {
              streak++
            } else if (i === 0) {
              // Si hoy aún no registró, permitimos empezar la racha desde ayer
              continue
            } else {
              break
            }
          }

          const loggedDays = fullHistory.filter(d => d.mood !== null || (d.hours !== null && d.hours > 0))
          const moodDays = fullHistory.filter(d => d.mood !== null && moodToNum(d.mood) !== null)
          const sleepDays = fullHistory.filter(d => d.hours !== null && d.hours > 0)
          const avgMood = moodDays.length > 0 ? moodDays.reduce((s, d) => s + moodToNum(d.mood), 0) / moodDays.length : null
          const avgSleep = sleepDays.length > 0 ? sleepDays.reduce((s, d) => s + d.hours, 0) / sleepDays.length : null
          const positiveDays = moodDays.filter(d => moodToNum(d.mood) >= 4).length

          const streakVerdict = avgMood === null
            ? { label: 'Sin datos suficientes', color: 'var(--gray-400)', bg: 'var(--gray-800)', msg: 'Registra tu estado de ánimo y sueño unos días para ver cómo evoluciona tu racha.' }
            : avgMood >= 3.8 && (avgSleep === null || avgSleep >= 7)
              ? { label: 'Racha muy buena', color: 'var(--green)', bg: 'rgba(16, 185, 129, 0.12)', msg: `Excelente equilibrio: promedio de ánimo ${avgMood.toFixed(1)}/5 y ${positiveDays} días positivos.` }
              : avgMood >= 2.8
                ? { label: 'Racha estable', color: 'var(--gold)', bg: 'var(--gold-tint)', msg: `Vas manteniendo una base constante (${avgMood.toFixed(1)}/5 de ánimo medio). Cuida tus horas de sueño.` }
                : { label: 'Racha baja · Cuídate', color: 'var(--red)', bg: 'rgba(239, 68, 68, 0.12)', msg: `Tu ánimo medio (${avgMood.toFixed(1)}/5) indica fatiga o estrés. Prioriza descanso y días suaves.` }

          // Calendario mensual
          const year = calendarMonth.getFullYear()
          const month = calendarMonth.getMonth()
          const monthName = calendarMonth.toLocaleDateString('es', { month: 'long', year: 'numeric' })
          const firstDayOfMonth = new Date(year, month, 1)
          // Lunes = 0 ... Domingo = 6
          const startWeekday = (firstDayOfMonth.getDay() + 6) % 7
          const daysInMonth = new Date(year, month + 1, 0).getDate()
          const calendarCells = []
          for (let b = 0; b < startWeekday; b++) calendarCells.push(null)
          for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            calendarCells.push({ day: d, iso, log: logsMap[iso] || null })
          }
          const selectedDayLog = logsMap[selectedCalendarDate] || null
          const selectedDayFormatted = selectedCalendarDate
            ? new Date(selectedCalendarDate + 'T12:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' })
            : ''

          // Lista detallada paginada (solo días con registro, o los más recientes si no hay ninguno)
          const PAGE_SIZE = 5
          const detailedList = (loggedDays.length > 0 ? loggedDays : fullHistory.slice(-14)).slice().reverse()
          const totalPages = Math.max(1, Math.ceil(detailedList.length / PAGE_SIZE))
          const safePage = Math.min(historyPage, totalPages)
          const pagedLogs = detailedList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Selector de Rango */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Rango
                </span>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {[
                    { id: 7, label: '7d' },
                    { id: 14, label: '14d' },
                    { id: 30, label: '30d' },
                    { id: 'all', label: 'Todo' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setHistoryRangeDays(opt.id)}
                      className={`btn btn-sm ${historyRangeDays === opt.id ? '' : 'btn-secondary'}`}
                      style={{ padding: '5px 11px', fontSize: 11.5, borderRadius: 999 }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resumen de Racha y Tendencia */}
              <div className="dash-section" style={{ paddingTop: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: 'var(--white)' }}>
                    <Flame size={15} style={{ color: 'var(--gold)' }} />
                    <span>Resumen de tu Racha</span>
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: streakVerdict.color,
                    background: streakVerdict.bg,
                    padding: '4px 10px',
                    borderRadius: 999,
                  }}>
                    {streakVerdict.label}
                  </span>
                </div>

                <div className="training-kpi-strip" style={{ borderBottom: 'none', marginBottom: 10 }}>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)', fontVariantNumeric: 'tabular-nums' }}>
                      {streak}d
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--gray-400)', marginTop: 2 }}>Racha activa</div>
                  </div>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                      {avgMood !== null ? `${moodEmoji[Math.round(avgMood)] || ''} ${avgMood.toFixed(1)}` : '—'}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--gray-400)', marginTop: 2 }}>Ánimo medio</div>
                  </div>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                      {avgSleep !== null ? `${avgSleep.toFixed(1)}h` : '—'}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--gray-400)', marginTop: 2 }}>Sueño medio</div>
                  </div>
                </div>

                <div style={{ fontSize: 12, color: 'var(--gray-400)', lineHeight: 1.45 }}>
                  {streakVerdict.msg}
                </div>
              </div>

              {/* Gráfica de Barras de Sueño y Mood */}
              <div className="dash-section">
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <BarChart3 size={16} style={{ color: 'var(--gold)' }} />
                    <span>Tendencia de Sueño y Ánimo</span>
                  </span>
                  {fullHistory.length > 30 && (
                    <span style={{ fontSize: 11, color: 'var(--gray-400)', fontWeight: 500 }}>Últimos 30d</span>
                  )}
                </div>

                <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
                  <div style={{ minWidth: chartSlice.length > 14 ? `${chartSlice.length * 26}px` : '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 100, marginBottom: 10, padding: '0 4px' }}>
                      {chartSlice.map((day, i) => {
                        const isToday = i === chartSlice.length - 1
                        const pct = day.hours ? (day.hours / maxSleep) * 100 : 0
                        const barColor = day.hours >= 7.5 ? 'var(--green)' : day.hours >= 6 ? 'var(--gold)' : day.hours ? 'var(--red)' : 'var(--gray-800)'
                        return (
                          <div key={day.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', minWidth: 16 }}>
                            <span style={{ fontSize: 8, color: 'var(--gray-400)', fontWeight: 700 }}>
                              {day.hours ? `${day.hours}h` : ''}
                            </span>
                            <div style={{
                              width: '100%',
                              height: `${Math.max(pct, day.hours ? 8 : 0)}%`,
                              background: barColor,
                              borderRadius: '4px 4px 0 0',
                              opacity: isToday ? 1 : 0.82
                            }} />
                          </div>
                        )
                      })}
                    </div>

                    <div style={{ display: 'flex', gap: 6, padding: '0 4px' }}>
                      {chartSlice.map((day, i) => {
                        const isToday = i === chartSlice.length - 1
                        return (
                          <div key={day.date} style={{ flex: 1, textAlign: 'center', minWidth: 16 }}>
                            <div style={{ fontSize: 9, color: isToday ? 'var(--gold)' : 'var(--gray-400)', fontWeight: isToday ? 800 : 600 }}>
                              {chartSlice.length > 14 ? day.dayNumber : day.label}
                            </div>
                            <div style={{ fontSize: 11, marginTop: 2 }}>
                              {day.mood ? moodEmoji[day.mood] : '—'}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Calendario de Estado de Ánimo */}
              <div className="dash-section no-border">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, color: 'var(--white)' }}>
                    <Calendar size={16} style={{ color: 'var(--gold)' }} />
                    <span style={{ textTransform: 'capitalize' }}>{monthName}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 30, height: 30 }}
                      onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                      title="Mes anterior"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    {(() => {
                      const nowDate = new Date()
                      const isCurrentOrFutureMonth = year > nowDate.getFullYear() || (year === nowDate.getFullYear() && month >= nowDate.getMonth())
                      return (
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={isCurrentOrFutureMonth}
                          style={{ width: 30, height: 30, opacity: isCurrentOrFutureMonth ? 0.3 : 1, cursor: isCurrentOrFutureMonth ? 'default' : 'pointer' }}
                          onClick={() => !isCurrentOrFutureMonth && setCalendarMonth(new Date(year, month + 1, 1))}
                          title="Mes siguiente"
                        >
                          <ChevronRight size={15} />
                        </button>
                      )
                    })()}
                  </div>
                </div>

                {/* Cabecera L-D */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6, textAlign: 'center' }}>
                  {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((wd) => (
                    <div key={wd} style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--gray-400)' }}>
                      {wd}
                    </div>
                  ))}
                </div>

                {/* Celdas del calendario */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <div key={`empty-${idx}`} style={{ height: 44 }} />
                    const todayIso = todayISO()
                    const isFuture = cell.iso > todayIso
                    const isSelected = !isFuture && cell.iso === selectedCalendarDate
                    const isToday = cell.iso === todayIso
                    const hasMood = cell.log?.mood !== null && cell.log?.mood !== undefined
                    const hasSleep = cell.log?.hours !== null && cell.log?.hours !== undefined
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={isFuture}
                        onClick={() => !isFuture && setSelectedCalendarDate(cell.iso)}
                        style={{
                          height: 44,
                          borderRadius: 11,
                          border: isSelected ? '1.5px solid var(--gold)' : isToday ? '1px solid var(--gold-border)' : '1px solid transparent',
                          background: isSelected ? 'var(--gold-tint)' : (!isFuture && (hasMood || hasSleep)) ? 'var(--gray-800)' : 'transparent',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 1,
                          cursor: isFuture ? 'default' : 'pointer',
                          opacity: isFuture ? 0.28 : 1,
                          padding: 2,
                        }}
                      >
                        <span style={{
                          fontSize: 10.5,
                          fontWeight: isToday || isSelected ? 700 : 500,
                          color: isToday || isSelected ? 'var(--gold)' : 'var(--gray-400)',
                          lineHeight: 1,
                        }}>
                          {cell.day}
                        </span>
                        <span style={{ fontSize: 14, lineHeight: 1.1, minHeight: 16, display: 'flex', alignItems: 'center' }}>
                          {isFuture
                            ? ''
                            : hasMood
                              ? moodEmoji[cell.log.mood]
                              : hasSleep
                                ? <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />
                                : <span style={{ fontSize: 10, color: 'var(--gray-600)' }}>·</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Detalle del día seleccionado */}
                <div style={{
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: '1px solid var(--card-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--white)', textTransform: 'capitalize' }}>
                      {selectedDayFormatted}
                      {selectedCalendarDate === todayISO() && (
                        <span style={{ fontSize: 10, color: 'var(--gold)', marginLeft: 6, fontWeight: 800 }}>HOY</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--gray-400)', marginTop: 2 }}>
                      {selectedDayLog?.hours
                        ? `${selectedDayLog.sleep_start && selectedDayLog.sleep_end ? `${selectedDayLog.sleep_start} → ${selectedDayLog.sleep_end} · ` : ''}${selectedDayLog.hours}h de sueño`
                        : 'Sin registro de sueño este día'}
                    </div>
                    {selectedDayLog?.notes && (
                      <div style={{ fontSize: 11.5, color: 'var(--gray-300)', fontStyle: 'italic', marginTop: 3 }}>
                        "{selectedDayLog.notes}"
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {selectedDayLog?.mood ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 20 }}>{moodEmoji[selectedDayLog.mood]}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)' }}>{moodLabels[selectedDayLog.mood]}</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--gray-500)' }}>Sin mood</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Listado Cronológico Paginado */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    Registros detallados ({detailedList.length})
                  </div>
                  {totalPages > 1 && (
                    <div style={{ fontSize: 11, color: 'var(--gray-400)', fontWeight: 600 }}>
                      Pág. {safePage} / {totalPages}
                    </div>
                  )}
                </div>

                {pagedLogs.map((day) => (
                  <div
                    key={day.date}
                    style={{
                      background: 'var(--gray-900)',
                      border: '1px solid var(--card-border)',
                      borderRadius: 16,
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--white)', textTransform: 'capitalize' }}>
                        {day.formattedDate}
                        {day.date === todayISO() && (
                          <span style={{ fontSize: 10, color: 'var(--gold)', marginLeft: 6, fontWeight: 800 }}>HOY</span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--gray-400)', marginTop: 2 }}>
                        {day.sleep_start && day.sleep_end ? `${day.sleep_start} → ${day.sleep_end} · ` : ''}
                        {day.hours ? `${day.hours} horas de sueño` : 'Sin registro de sueño'}
                      </div>
                      {day.notes && (
                        <div style={{ fontSize: 11.5, color: 'var(--gray-300)', fontStyle: 'italic', marginTop: 4 }}>
                          "{day.notes}"
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      {day.mood ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 18 }}>{moodEmoji[day.mood]}</span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)' }}>{moodLabels[day.mood]}</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--gray-500)' }}>Sin mood</span>
                      )}
                    </div>
                  </div>
                ))}

                {totalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={safePage <= 1}
                      onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                      style={{ opacity: safePage <= 1 ? 0.45 : 1, padding: '6px 12px', fontSize: 12 }}
                    >
                      <ChevronLeft size={14} /> Anterior
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={safePage >= totalPages}
                      onClick={() => setHistoryPage(p => Math.min(totalPages, p + 1))}
                      style={{ opacity: safePage >= totalPages ? 0.45 : 1, padding: '6px 12px', fontSize: 12 }}
                    >
                      Siguiente <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })()}

      </main>
      </PullToRefresh>
    </div>
  )
}
