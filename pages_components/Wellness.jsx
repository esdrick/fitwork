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
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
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
    <div style={{ marginBottom: 10, width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: 'var(--gray-400)', marginBottom: 5 }}>
        <span>{label}</span>
        <span style={{ color: 'var(--white)', fontWeight: 500, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{Math.round(value)}%</span>
      </div>
      <div style={{ height: 6, background: 'var(--gray-800)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: color, borderRadius: 99, transition: 'width 0.7s ease' }} />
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
  const [weeklyTrends, setWeeklyTrends] = useState(() => cacheGet('wellness_weekly_trends') || [])

  useEffect(() => {
    wellnessMetricsService.getTrends(12)
      .then((res) => {
        const weeks = res?.weeks || []
        setWeeklyTrends(weeks)
        cacheSet('wellness_weekly_trends', weeks)
      })
      .catch(() => {})
  }, [])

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
          <HeaderSyncIndicator />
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
      <main className="main-container" style={{ maxWidth: '720px' }}>

        <div style={{ marginBottom: '20px' }}>
          <h1 className="page-title" style={{ marginBottom: '4px' }}>Bienestar</h1>
          <p className="page-subtitle">Sueño, estado de ánimo y preparación diaria</p>
        </div>

        {/* NAVEGACIÓN POR PESTAÑAS (ESTILO PILL MODERNO) */}
        <div className="pill-segmented">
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
                className={`pill-segmented-btn ${active ? 'active' : ''}`}
              >
                <Icon size={15} style={{ flexShrink: 0 }} />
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
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <CheckCircle2 size={18} style={{ color: 'var(--green)', flexShrink: 0 }} />
                    <span>Check-in completado</span>
                  </div>
                  <button onClick={() => setEditing(true)} className="icon-btn" title="Editar registro" style={{ marginRight: '-8px' }}>
                    <Edit2 size={17} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', borderTop: '1px solid var(--card-border)', paddingTop: 14 }}>
                  {/* Sueño */}
                  <div style={{ textAlign: 'center', paddingRight: 12, borderRight: '1px solid var(--card-border)' }}>
                    <div style={{ fontSize: 13, color: 'var(--gray-400)', fontWeight: 400, marginBottom: 6 }}>
                      Sueño de anoche
                    </div>
                    <div style={{ fontFamily: 'var(--font)', fontWeight: 600, fontSize: 28, color: 'var(--gold)', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
                      {todayLog.sleep_hours ? `${todayLog.sleep_hours}h` : '—'}
                    </div>
                    {todayLog.sleep_start && todayLog.sleep_end && (
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
                        {todayLog.sleep_start} → {todayLog.sleep_end}
                      </div>
                    )}
                  </div>

                  {/* Mood */}
                  <div style={{ textAlign: 'center', paddingLeft: 12 }}>
                    <div style={{ fontSize: 13, color: 'var(--gray-400)', fontWeight: 400, marginBottom: 6 }}>
                      Estado de ánimo
                    </div>
                    <div style={{ fontSize: 28, lineHeight: 1.1 }}>
                      {todayLog.mood ? moodEmoji[todayLog.mood] : '—'}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--white)', marginTop: 6 }}>
                      {todayLog.mood ? moodLabels[todayLog.mood] : 'Sin registro'}
                    </div>
                  </div>
                </div>

                {todayLog.notes && (
                  <div style={{
                    marginTop: 14, paddingTop: 12,
                    borderTop: '1px solid var(--card-border)',
                    fontSize: 14, color: 'var(--gray-300)', fontStyle: 'normal',
                    lineHeight: 1.45
                  }}>
                    «{todayLog.notes}»
                  </div>
                )}
              </div>
            ) : (
              /* Formulario de Check-in */
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <Moon size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span>{editing ? 'Editar check-in' : 'Check-in de descanso'}</span>
                  </div>
                  {editing && (
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      style={{
                        background: 'transparent', border: 'none', color: 'var(--gray-400)',
                        fontSize: 14, fontWeight: 500, minHeight: 44, padding: '0 4px', cursor: 'pointer', flexShrink: 0
                      }}
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                {/* Slider Horas + 5-Preset Symmetric Grid */}
                <div style={{ marginBottom: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                    <label className="label" style={{ margin: 0 }}>Horas de sueño</label>
                    <span style={{ fontFamily: 'var(--font)', fontWeight: 600, fontSize: 20, color: sleepHours ? 'var(--gold)' : 'var(--gray-500)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
                      {sleepHours !== '' ? `${parseFloat(sleepHours)}h` : '0h'}
                    </span>
                  </div>
                  <input
                    type="range" min={0} max={12} step={0.5}
                    value={sleepHours === '' ? 0 : sleepHours}
                    onChange={e => setSleepHours(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', accentColor: 'var(--gold)', height: '6px' }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8, marginTop: 12 }}>
                    {[6, 7, 7.5, 8, 9].map(h => {
                      const active = parseFloat(sleepHours) === h
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setSleepHours(String(h))}
                          style={{
                            minHeight: 42,
                            padding: '8px 4px',
                            borderRadius: 999,
                            border: active ? '1px solid var(--gold)' : '1px solid var(--card-border)',
                            background: active ? 'var(--gold)' : 'var(--surface-subtle)',
                            color: active ? 'var(--btn-text)' : 'var(--gray-300)',
                            fontSize: 14,
                            fontWeight: 500,
                            fontVariantNumeric: 'tabular-nums',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all var(--transition)',
                          }}
                        >
                          {h}h
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Inputs de Horario (Adaptables y sin desbordes) */}
                <div className="sleep-time-grid" style={{ marginBottom: 22 }}>
                  <div style={{ minWidth: 0 }}>
                    <label className="label">Me acosté (opcional)</label>
                    <input
                      type="time"
                      className="input"
                      value={sleepStart}
                      style={{ width: '100%', boxSizing: 'border-box' }}
                      onChange={e => { setSleepStart(e.target.value); calcSleepHours(e.target.value, sleepEnd) }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label className="label">Me levanté (opcional)</label>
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
                <div style={{ marginBottom: 22 }}>
                  <label className="label" style={{ marginBottom: 10 }}>¿Cómo te sientes hoy?</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6, width: '100%' }}>
                    {MOOD_OPTIONS.map(opt => {
                      const active = mood === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setMood(active ? null : opt.value)}
                          title={opt.label}
                          style={{
                            minWidth: 0,
                            minHeight: 68,
                            padding: '10px 4px',
                            borderRadius: 'var(--radius-sm)',
                            border: active ? '1.5px solid var(--gold)' : '1px solid var(--card-border)',
                            background: active ? 'var(--gold-tint)' : 'var(--surface-subtle)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            transition: 'all var(--transition)'
                          }}
                        >
                          <span style={{ fontSize: 22, lineHeight: 1 }}>{opt.emoji}</span>
                          <span style={{
                            fontSize: 11.5,
                            fontWeight: 500,
                            color: active ? 'var(--gold)' : 'var(--gray-300)',
                            fontFamily: 'var(--font)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%'
                          }}>
                            {opt.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Notas */}
                <div style={{ marginBottom: 20 }}>
                  <label className="label">Notas personales (opcional)</label>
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
                  <div className="error" style={{ marginBottom: 14 }}>
                    <span>{saveError}</span>
                    <button type="button" onClick={() => setSaveError('')} className="error-close"><X size={16} /></button>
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

            {/* SECCIÓN PLANA: PREPARACIÓN + AUTORREGULACIÓN */}
            {recovery && (() => {
              const score = Math.round(recovery.index || 0)
              const autoReg = score >= 75
                ? {
                    badge: 'Luz verde · Sobrecarga progresiva',
                    headline: 'Día ideal para subir +2.5 kg o buscar +1 repetición (RPE 8–9)',
                    detail: 'Tu descanso y balance muscular están en zona óptima. Aprovecha esta ventana para tus levantamientos principales.',
                    accent: 'var(--green)',
                    border: 'rgba(46, 204, 113, 0.28)'
                  }
                : score >= 50
                ? {
                    badge: 'Carga estable · Mantener intensidad',
                    headline: 'Mantén tus pesos actuales y deja 2 repeticiones en recámara (RPE 7–8)',
                    detail: 'Recuperación moderada. Cumple el volumen programado hoy cuidando la técnica sin forzar el fallo.',
                    accent: 'var(--gold)',
                    border: 'var(--gold-border)'
                  }
                : {
                    badge: 'Descarga recomendada · Reducir fatiga',
                    headline: 'Reduce 1 serie por ejercicio o baja 10% la carga hoy (RPE 6–7)',
                    detail: 'Se detecta fatiga acumulada o déficit de sueño. Una sesión suave hoy protegerá tus articulaciones y acelerará tu recuperación.',
                    accent: 'var(--red)',
                    border: 'rgba(231, 76, 60, 0.3)'
                  }

              return (
                <div className="dash-section no-border">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 18 }}>
                    <div className="card-title" style={{ margin: 0 }}>
                      <Activity size={18} style={{ color: recoveryColor, flexShrink: 0 }} />
                      <span>Preparación de hoy</span>
                    </div>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999,
                      fontSize: 12, fontWeight: 500, textTransform: 'capitalize', flexShrink: 0,
                      background: recovery.status === 'óptimo' ? 'rgba(46,204,113,0.14)' :
                                  recovery.status === 'moderado' ? 'var(--gold-tint)' :
                                  'rgba(231,76,60,0.14)',
                      color: recoveryColor, border: `1px solid ${autoReg.border}`
                    }}>
                      {recovery.status}
                    </span>
                  </div>

                  {/* Score Ring + Headline limpio */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
                    <div style={{ position: 'relative', width: 76, height: 76, flexShrink: 0 }}>
                      <ScoreRing value={recovery.index} size={76} color={recoveryColor} />
                      <div style={{
                        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', fontFamily: 'var(--font)', fontWeight: 600, fontSize: 20,
                        color: recoveryColor, lineHeight: 1, fontVariantNumeric: 'tabular-nums'
                      }}>
                        <span>{score}%</span>
                      </div>
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: autoReg.accent, marginBottom: 4 }}>
                        {autoReg.badge}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--white)', lineHeight: 1.35 }}>
                        {autoReg.headline}
                      </div>
                    </div>
                  </div>

                  {/* Tira plana de métricas con líneas divisorias (estilo Twitter/iOS, sin cajas) */}
                  <div className="bento-kpi-grid" style={{ borderTop: '1px solid var(--card-border)', marginBottom: 20 }}>
                    <div className="bento-kpi-tile">
                      <div className="bento-kpi-top"><span>Descanso (7d)</span></div>
                      <div className="bento-kpi-val" style={{ fontSize: 18 }}>{recovery.rest_days_last_7} días libres</div>
                    </div>
                    <div className="bento-kpi-tile">
                      <div className="bento-kpi-top"><span>Sueño medio</span></div>
                      <div className="bento-kpi-val" style={{ fontSize: 18, color: 'var(--gold)' }}>{recovery.avg_sleep_hours ? `${recovery.avg_sleep_hours}h` : '—'}</div>
                    </div>
                    <div className="bento-kpi-tile">
                      <div className="bento-kpi-top"><span>Ánimo medio</span></div>
                      <div className="bento-kpi-val" style={{ fontSize: 18 }}>{recovery.avg_mood ? `${recovery.avg_mood}/5` : '—'}</div>
                    </div>
                    <div className="bento-kpi-tile">
                      <div className="bento-kpi-top"><span>Volumen (7d)</span></div>
                      <div className="bento-kpi-val" style={{ fontSize: 18 }}>{recovery.weekly_volume_kg?.toLocaleString('es-ES') || 0} kg</div>
                    </div>
                  </div>

                  {/* Nota de autorregulación limpia con acento lateral + Botones táctiles */}
                  <div style={{ marginBottom: recovery.breakdown ? 22 : 0 }}>
                    <p style={{
                      fontSize: 14,
                      color: 'var(--gray-300)',
                      lineHeight: 1.45,
                      paddingLeft: 12,
                      borderLeft: `2px solid ${autoReg.accent}`,
                      marginBottom: 16,
                    }}>
                      {autoReg.detail}
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => navigateTo('workouts')}
                        className="btn"
                        style={{ borderRadius: 999, padding: '10px 12px' }}
                      >
                        <Dumbbell size={15} style={{ flexShrink: 0 }} />
                        <span>Entrenar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('coach')}
                        className="btn btn-secondary"
                        style={{ borderRadius: 999, padding: '10px 12px' }}
                      >
                        <Sparkles size={15} style={{ flexShrink: 0 }} />
                        <span>FitCoach IA</span>
                      </button>
                    </div>
                  </div>

                  {recovery.breakdown && (
                    <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: 18 }}>
                      <div style={{ fontSize: 13, color: 'var(--gray-400)', fontWeight: 500, marginBottom: 12 }}>
                        Desglose de factores
                      </div>
                      <MiniBar label="Descanso y días libres (40%)" value={recovery.breakdown.rest}
                        color={recovery.breakdown.rest >= 70 ? 'var(--green)' : recovery.breakdown.rest >= 45 ? 'var(--gold)' : 'var(--red)'} />
                      <MiniBar label="Horas de sueño (35%)" value={recovery.breakdown.sleep}
                        color={recovery.breakdown.sleep >= 70 ? 'var(--green)' : recovery.breakdown.sleep >= 45 ? 'var(--gold)' : 'var(--red)'} />
                      <MiniBar label="Estado de ánimo (25%)" value={recovery.breakdown.mood}
                        color={recovery.breakdown.mood >= 70 ? 'var(--green)' : recovery.breakdown.mood >= 45 ? 'var(--gold)' : 'var(--red)'} />
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        )}

        {/* ─── TAB 2: ANÁLISIS & RECOMENDACIONES SEMANALES (PLANO, SIN CARDS) ─── */}
        {activeTab === 'insights' && (
          <div>
            {/* Tira plana de Resumen Semanal */}
            <div className="training-kpi-strip" style={{ borderTop: '1px solid var(--card-border)' }}>
              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 400, color: 'var(--gray-400)' }}>
                  Sueño medio
                </div>
                <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--gold)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
                  {weeklyStats.avgSleep}<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--gray-400)', marginLeft: 2 }}>h</span>
                </div>
                <div style={{ fontSize: 12, color: parseFloat(weeklyStats.avgSleep) >= 7 ? 'var(--green)' : 'var(--gold)', fontWeight: 500, marginTop: 2 }}>
                  {parseFloat(weeklyStats.avgSleep) >= 7 ? 'Óptimo' : '< 7h'}
                </div>
              </div>

              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 400, color: 'var(--gray-400)' }}>
                  Ánimo medio
                </div>
                <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--white)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
                  {weeklyStats.avgMood}<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--gray-400)', marginLeft: 2 }}>/5</span>
                </div>
                <div style={{ fontSize: 12, color: parseFloat(weeklyStats.avgMood) >= 3.8 ? 'var(--green)' : 'var(--gray-400)', fontWeight: 500, marginTop: 2 }}>
                  {parseFloat(weeklyStats.avgMood) >= 4 ? 'Alto' : parseFloat(weeklyStats.avgMood) >= 3 ? 'Estable' : 'Bajo'}
                </div>
              </div>

              <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 400, color: 'var(--gray-400)' }}>
                  Registros
                </div>
                <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--white)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
                  {weeklyStats.loggedDaysCount}<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--gray-400)', marginLeft: 2 }}>/7</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 500, marginTop: 2 }}>
                  {weeklyStats.loggedDaysCount >= 5 ? 'Constante' : 'Diario'}
                </div>
              </div>
            </div>

            {/* Distribución de Estado de Ánimo */}
            <div className="dash-section">
              <div className="card-title" style={{ marginBottom: 16 }}>
                <Heart size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Distribución de ánimo (7 días)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {weeklyStats.moodDistribution.map(item => (
                  <div key={item.value} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    <span style={{ fontSize: 18, width: 24, textAlign: 'center', flexShrink: 0 }}>{item.emoji}</span>
                    <span style={{ width: 76, color: 'var(--gray-300)', fontWeight: 400, flexShrink: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.label}
                    </span>
                    <div style={{ flex: 1, minWidth: 0, height: 6, background: 'var(--gray-800)', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${item.pct}%`, background: 'var(--gold)', borderRadius: 99 }} />
                    </div>
                    <span style={{ minWidth: 68, textAlign: 'right', color: 'var(--gray-400)', fontSize: 13, fontWeight: 500, fontVariantNumeric: 'tabular-nums', flexShrink: 0, whiteSpace: 'nowrap' }}>
                      {item.count}d ({item.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tendencia semanal a largo plazo (ánimo y sueño semana a semana) */}
            <div className="dash-section">
              <div className="card-title" style={{ marginBottom: 16 }}>
                <TrendingUp size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Tendencia semanal (largo plazo)</span>
              </div>
              {weeklyTrends.length < 2 ? (
                <p style={{ fontSize: 14, color: 'var(--gray-400)', lineHeight: 1.45, margin: 0 }}>
                  Pide un par de "Resúmenes semanales" al coach para empezar a ver aquí cómo evoluciona tu ánimo y sueño semana a semana.
                </p>
              ) : (
                <div style={{ overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
                  <div style={{ minWidth: weeklyTrends.length > 8 ? `${weeklyTrends.length * 36}px` : '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 104, marginBottom: 10, padding: '0 4px' }}>
                      {weeklyTrends.map((w, i) => {
                        const isLast = i === weeklyTrends.length - 1
                        const sleep = w.avg_sleep_hours ? Number(w.avg_sleep_hours) : null
                        const pct = sleep ? (sleep / 10) * 100 : 0
                        const barColor = sleep >= 7.5 ? 'var(--green)' : sleep >= 6 ? 'var(--gold)' : sleep ? 'var(--red)' : 'var(--gray-800)'
                        return (
                          <div key={w.week_start} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', minWidth: 22 }}>
                            <span style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                              {sleep ? `${sleep.toFixed(1)}h` : ''}
                            </span>
                            <div style={{
                              width: '100%',
                              height: `${Math.max(pct, sleep ? 8 : 0)}%`,
                              background: barColor,
                              borderRadius: '4px 4px 0 0',
                              opacity: isLast ? 1 : 0.82
                            }} />
                          </div>
                        )
                      })}
                    </div>
                    <div style={{ display: 'flex', gap: 8, padding: '0 4px' }}>
                      {weeklyTrends.map((w, i) => {
                        const isLast = i === weeklyTrends.length - 1
                        const moodVal = w.avg_mood ? Math.round(Number(w.avg_mood)) : null
                        const weekLabel = new Date(w.week_start + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' })
                        return (
                          <div key={w.week_start} style={{ flex: 1, textAlign: 'center', minWidth: 22 }}>
                            <div style={{ fontSize: 10, color: isLast ? 'var(--gold)' : 'var(--gray-400)', fontWeight: isLast ? 600 : 400 }}>
                              {weekLabel}
                            </div>
                            <div style={{ fontSize: 13, marginTop: 2 }}>
                              {moodVal ? moodEmoji[moodVal] : '—'}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Recomendaciones Semanales (filas limpias con divisores, sin cajas) */}
            <div className="dash-section no-border">
              <div className="card-title" style={{ marginBottom: 12 }}>
                <Sparkles size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Recomendaciones semanales</span>
              </div>

              {(() => {
                const insights = getWeeklyInsights(todayLog, recovery, fullHistory)
                if (!insights.length) {
                  return (
                    <p style={{ padding: '12px 0', color: 'var(--gray-400)', fontSize: 14, lineHeight: 1.45 }}>
                      Continúa registrando tus horas de sueño y estado de ánimo durante 3–4 días para generar recomendaciones personalizadas.
                    </p>
                  )
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {insights.map((item, i) => {
                      const Icon = item.icon || Lightbulb
                      const color = item.type === 'success' ? 'var(--green)' : item.type === 'warning' ? 'var(--red)' : 'var(--gold)'
                      return (
                        <div key={i} style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 12,
                          padding: '16px 0',
                          borderBottom: i < insights.length - 1 ? '1px solid var(--card-border)' : 'none',
                        }}>
                          <Icon size={18} style={{ color, flexShrink: 0, marginTop: 2 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--white)', marginBottom: 4 }}>
                              {item.title}
                            </div>
                            <p style={{ fontSize: 14, color: 'var(--gray-400)', lineHeight: 1.45, margin: 0 }}>
                              {item.message}
                            </p>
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

        {/* ─── TAB 3: HISTORIAL MOOD & SUEÑO DÍA A DÍA (PLANO, SIN CARDS) ─────── */}
        {activeTab === 'history' && (() => {
          const chartSlice = fullHistory.slice(-30)
          const logsMap = Object.fromEntries(fullHistory.map(d => [d.date, d]))

          let streak = 0
          const rev = fullHistory.slice().reverse()
          for (let i = 0; i < rev.length; i++) {
            const hasEntry = rev[i].mood !== null || (rev[i].hours !== null && rev[i].hours > 0)
            if (hasEntry) {
              streak++
            } else if (i === 0) {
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
            ? { label: 'Sin datos', color: 'var(--gray-400)', bg: 'var(--surface-subtle)', msg: 'Registra tu estado de ánimo y sueño unos días para ver cómo evoluciona tu racha.' }
            : avgMood >= 3.8 && (avgSleep === null || avgSleep >= 7)
              ? { label: 'Muy buena', color: 'var(--green)', bg: 'rgba(16, 185, 129, 0.12)', msg: `Excelente equilibrio: promedio de ánimo ${avgMood.toFixed(1)}/5 y ${positiveDays} días positivos.` }
              : avgMood >= 2.8
                ? { label: 'Estable', color: 'var(--gold)', bg: 'var(--gold-tint)', msg: `Vas manteniendo una base constante (${avgMood.toFixed(1)}/5 de ánimo medio). Cuida tus horas de sueño.` }
                : { label: 'Baja · Cuídate', color: 'var(--red)', bg: 'rgba(239, 68, 68, 0.12)', msg: `Tu ánimo medio (${avgMood.toFixed(1)}/5) indica fatiga o estrés. Prioriza descanso y días suaves.` }

          const year = calendarMonth.getFullYear()
          const month = calendarMonth.getMonth()
          const monthName = calendarMonth.toLocaleDateString('es', { month: 'long', year: 'numeric' })
          const firstDayOfMonth = new Date(year, month, 1)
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

          const PAGE_SIZE = 5
          const detailedList = (loggedDays.length > 0 ? loggedDays : fullHistory.slice(-14)).slice().reverse()
          const totalPages = Math.max(1, Math.ceil(detailedList.length / PAGE_SIZE))
          const safePage = Math.min(historyPage, totalPages)
          const pagedLogs = detailedList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

          return (
            <div>
              {/* Resumen de Racha + Selector de Rango */}
              <div className="dash-section" style={{ paddingTop: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <Flame size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span>Resumen de racha</span>
                  </div>
                  <div className="seg-control">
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
                        className={`seg-btn ${historyRangeDays === opt.id ? 'active' : ''}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="training-kpi-strip" style={{ borderTop: '1px solid var(--card-border)', marginBottom: 14 }}>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--gold)', fontVariantNumeric: 'tabular-nums' }}>
                      {streak}d
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>Racha activa</div>
                  </div>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                      {avgMood !== null ? `${moodEmoji[Math.round(avgMood)] || ''} ${avgMood.toFixed(1)}` : '—'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>Ánimo medio</div>
                  </div>
                  <div className="training-kpi-item" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                      {avgSleep !== null ? `${avgSleep.toFixed(1)}h` : '—'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>Sueño medio</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <p style={{ fontSize: 14, color: 'var(--gray-400)', lineHeight: 1.45, margin: 0, flex: 1 }}>
                    {streakVerdict.msg}
                  </p>
                  <span style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: streakVerdict.color,
                    background: streakVerdict.bg,
                    padding: '4px 10px',
                    borderRadius: 999,
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                  }}>
                    {streakVerdict.label}
                  </span>
                </div>
              </div>

              {/* Gráfica de Barras de Sueño y Mood */}
              <div className="dash-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <BarChart3 size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span>Tendencia de sueño y ánimo</span>
                  </div>
                  {fullHistory.length > 30 && (
                    <span style={{ fontSize: 12, color: 'var(--gray-400)', fontWeight: 400, flexShrink: 0 }}>Últimos 30d</span>
                  )}
                </div>

                <div style={{ overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
                  <div style={{ minWidth: chartSlice.length > 14 ? `${chartSlice.length * 28}px` : '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 104, marginBottom: 10, padding: '0 4px' }}>
                      {chartSlice.map((day, i) => {
                        const isToday = i === chartSlice.length - 1
                        const pct = day.hours ? (day.hours / maxSleep) * 100 : 0
                        const barColor = day.hours >= 7.5 ? 'var(--green)' : day.hours >= 6 ? 'var(--gold)' : day.hours ? 'var(--red)' : 'var(--gray-800)'
                        return (
                          <div key={day.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', minWidth: 18 }}>
                            <span style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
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
                          <div key={day.date} style={{ flex: 1, textAlign: 'center', minWidth: 18 }}>
                            <div style={{ fontSize: 11, color: isToday ? 'var(--gold)' : 'var(--gray-400)', fontWeight: isToday ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>
                              {chartSlice.length > 14 ? day.dayNumber : day.label}
                            </div>
                            <div style={{ fontSize: 13, marginTop: 2 }}>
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
              <div className="dash-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <Calendar size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span style={{ textTransform: 'capitalize' }}>{monthName}</span>
                  </div>
                  <div className="week-nav">
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                      title="Mes anterior"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {(() => {
                      const nowDate = new Date()
                      const isCurrentOrFutureMonth = year > nowDate.getFullYear() || (year === nowDate.getFullYear() && month >= nowDate.getMonth())
                      return (
                        <button
                          type="button"
                          disabled={isCurrentOrFutureMonth}
                          style={{ opacity: isCurrentOrFutureMonth ? 0.3 : 1, cursor: isCurrentOrFutureMonth ? 'default' : 'pointer' }}
                          onClick={() => !isCurrentOrFutureMonth && setCalendarMonth(new Date(year, month + 1, 1))}
                          title="Mes siguiente"
                        >
                          <ChevronRight size={16} />
                        </button>
                      )
                    })()}
                  </div>
                </div>

                {/* Cabecera L-D */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, marginBottom: 6, textAlign: 'center' }}>
                  {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((wd) => (
                    <div key={wd} style={{ fontSize: 11, fontWeight: 500, color: 'var(--gray-400)' }}>
                      {wd}
                    </div>
                  ))}
                </div>

                {/* Celdas del calendario */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <div key={`empty-${idx}`} style={{ height: 46 }} />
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
                          height: 46,
                          minWidth: 0,
                          borderRadius: 12,
                          border: isSelected ? '1.5px solid var(--gold)' : isToday ? '1px solid var(--gold-border)' : '1px solid transparent',
                          background: isSelected ? 'var(--gold-tint)' : (!isFuture && (hasMood || hasSleep)) ? 'var(--surface-subtle)' : 'transparent',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 2,
                          cursor: isFuture ? 'default' : 'pointer',
                          opacity: isFuture ? 0.28 : 1,
                          padding: 2,
                        }}
                      >
                        <span style={{
                          fontSize: 11,
                          fontWeight: isToday || isSelected ? 600 : 400,
                          color: isToday || isSelected ? 'var(--gold)' : 'var(--gray-400)',
                          lineHeight: 1,
                          fontVariantNumeric: 'tabular-nums',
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
                  marginTop: 14,
                  paddingTop: 14,
                  borderTop: '1px solid var(--card-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--white)', textTransform: 'capitalize' }}>
                      {selectedDayFormatted}
                      {selectedCalendarDate === todayISO() && (
                        <span style={{ fontSize: 12, color: 'var(--gold)', marginLeft: 6, fontWeight: 500 }}>Hoy</span>
                      )}
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--gray-400)', marginTop: 2 }}>
                      {selectedDayLog?.hours
                        ? `${selectedDayLog.sleep_start && selectedDayLog.sleep_end ? `${selectedDayLog.sleep_start} → ${selectedDayLog.sleep_end} · ` : ''}${selectedDayLog.hours}h de sueño`
                        : 'Sin registro de sueño este día'}
                    </div>
                    {selectedDayLog?.notes && (
                      <div style={{ fontSize: 14, color: 'var(--gray-300)', fontStyle: 'normal', marginTop: 4, wordBreak: 'break-word' }}>
                        «{selectedDayLog.notes}»
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {selectedDayLog?.mood ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 20 }}>{moodEmoji[selectedDayLog.mood]}</span>
                        <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--gold)' }}>{moodLabels[selectedDayLog.mood]}</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Sin ánimo</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Listado Cronológico Paginado (filas limpias con divisores, sin cards) */}
              <div className="dash-section no-border">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div className="card-title" style={{ margin: 0 }}>
                    <span>Registros detallados ({detailedList.length})</span>
                  </div>
                  {totalPages > 1 && (
                    <div style={{ fontSize: 13, color: 'var(--gray-400)', fontWeight: 400, fontVariantNumeric: 'tabular-nums' }}>
                      Pág. {safePage} / {totalPages}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {pagedLogs.map((day, idx) => (
                    <div
                      key={day.date}
                      style={{
                        padding: '14px 0',
                        borderBottom: idx < pagedLogs.length - 1 ? '1px solid var(--card-border)' : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--white)', textTransform: 'capitalize' }}>
                          {day.formattedDate}
                          {day.date === todayISO() && (
                            <span style={{ fontSize: 12, color: 'var(--gold)', marginLeft: 6, fontWeight: 500 }}>Hoy</span>
                          )}
                        </div>
                        <div style={{ fontSize: 14, color: 'var(--gray-400)', marginTop: 2 }}>
                          {day.sleep_start && day.sleep_end ? `${day.sleep_start} → ${day.sleep_end} · ` : ''}
                          {day.hours ? `${day.hours} horas de sueño` : 'Sin registro de sueño'}
                        </div>
                        {day.notes && (
                          <div style={{ fontSize: 14, color: 'var(--gray-300)', fontStyle: 'normal', marginTop: 4, wordBreak: 'break-word' }}>
                            «{day.notes}»
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {day.mood ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 18 }}>{moodEmoji[day.mood]}</span>
                            <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--gold)' }}>{moodLabels[day.mood]}</span>
                          </div>
                        ) : (
                          <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Sin ánimo</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {totalPages > 1 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={safePage <= 1}
                      onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                      style={{ borderRadius: 999 }}
                    >
                      <ChevronLeft size={15} /> Anterior
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      disabled={safePage >= totalPages}
                      onClick={() => setHistoryPage(p => Math.min(totalPages, p + 1))}
                      style={{ borderRadius: 999 }}
                    >
                      Siguiente <ChevronRight size={15} />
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
