'use client'

import { useState } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  Activity,
  Dumbbell,
  Award,
  Flame,
  Clock,
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Lock,
  Sparkles,
  RefreshCw,
} from 'lucide-react'
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { formatDuration } from '@/services/workouts'
import { getActivityIcon } from '@/components/ExtraWorkoutModal'
import WeeklyAiReportSheet from '@/components/WeeklyAiReportSheet'

const TIER_COLORS = {
  elite: 'var(--green)',
  good: 'var(--gold)',
  in_progress: 'var(--gold)',
  partial: '#F59E0B',
  low: 'var(--red)',
  empty: 'var(--gray-500)',
}

const PILLAR_ICONS = {
  energia: Zap,
  capacidad: Activity,
  musculacion: Dumbbell,
  nivel: Award,
}

const PILLAR_RADAR_SCORE = { up: 100, stable: 62, down: 28 }

const DAY_ABBR = {
  monday: 'L',
  tuesday: 'M',
  wednesday: 'X',
  thursday: 'J',
  friday: 'V',
  saturday: 'S',
  sunday: 'D',
}

function ScoreRing({ score = 0, color = 'var(--gold)', size = 58, strokeWidth = 5 }) {
  const safeVal = Math.max(0, Math.min(100, Number(score) || 0))
  const r = (size - strokeWidth * 2) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (safeVal / 100) * circ
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gray-800)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        fontSize: 15,
        color: 'var(--white)',
        fontVariantNumeric: 'tabular-nums',
      }}>
        {safeVal}
      </div>
    </div>
  )
}

export default function WeeklySummaryCard({
  summary,
  aiAnalysis = null,
  aiLoading = false,
  onRefreshAnalysis = null,
  onOpenMuscleMap = null,
}) {
  const [showMissedDetails, setShowMissedDetails] = useState(false)
  const [showAiSheet, setShowAiSheet] = useState(false)

  if (!summary) return null

  const accent = TIER_COLORS[summary.tier] || 'var(--gold)'
  const {
    isCurrentWeek,
    adherence,
    metrics,
    cardio,
    deltas,
    verdict,
    pillars,
    dayBreakdown,
    missedDays,
    musclesTrained,
    musclesMissed,
    musclesUpcoming = [],
  } = summary

  const nivelPillar = pillars.find((p) => p.key === 'nivel')
  const hasCardioOrExtra = Boolean(cardio && cardio.sessionsCount > 0)
  const displayTitle = aiAnalysis?.headline || verdict.title
  const displaySummary = aiAnalysis?.summary || verdict.summary
  const radarData = pillars.map((p) => ({ subject: p.label, value: PILLAR_RADAR_SCORE[p.status] ?? 50 }))
  const aiHighlightsCount = aiAnalysis?.highlights?.length || 0
  const aiRisksCount = aiAnalysis?.risksAndGaps?.length || 0
  const aiRecsCount = aiAnalysis?.recommendations?.length || 0

  const formatBadgeText = (raw) => {
    if (!raw) return ''
    const lower = String(raw).toLowerCase()
    return lower.charAt(0).toUpperCase() + lower.slice(1)
  }

  return (
    <div className="bento-stack">
      {/* 1. Veredicto compacto iOS 26 + Calendario 7 días */}
      <div className="dash-section">
        {/* Fila superior: estado limpio + botón refrescar circular */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 11px',
            borderRadius: '999px',
            background: 'var(--surface-subtle)',
            fontSize: 12,
            fontWeight: 600,
            color: accent,
            letterSpacing: '-0.01em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 'calc(100% - 44px)',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: accent, flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{formatBadgeText(verdict.badge)}</span>
          </span>
          {typeof onRefreshAnalysis === 'function' && (
            <button
              type="button"
              onClick={onRefreshAnalysis}
              disabled={aiLoading}
              title="Actualizar análisis"
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: 'var(--surface-subtle)',
                border: 'none',
                color: 'var(--gray-400)',
                cursor: aiLoading ? 'default' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <RefreshCw size={14} className={aiLoading ? 'animate-spin' : ''} />
            </button>
          )}
        </div>

        {/* Ring + Titular alineado */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <ScoreRing score={summary.score} color={accent} size={64} strokeWidth={5.5} />
          <h2 style={{
            margin: 0,
            flex: 1,
            minWidth: 0,
            fontFamily: 'var(--font)',
            fontSize: 17,
            fontWeight: 600,
            color: 'var(--white)',
            lineHeight: 1.3,
            letterSpacing: '-0.02em',
          }}>
            {displayTitle}
          </h2>
        </div>

        <p style={{ margin: '14px 0 16px', fontSize: 13.5, color: 'var(--gray-400)', lineHeight: 1.55 }}>
          {displaySummary}
        </p>

        {/* Sub-tile agrupado para el calendario de 7 días */}
        <div style={{
          background: 'var(--surface-subtle)',
          borderRadius: 18,
          padding: '12px 12px 10px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, padding: '0 4px', fontSize: 12 }}>
            <span style={{ color: 'var(--white)', fontWeight: 600 }}>
              {summary.hasRoutinePlan
                ? `${adherence.completedSessionsCount} de ${adherence.plannedSessionsCount} sesiones${metrics.extraCount > 0 ? ` · +${metrics.extraCount} extra` : ''}`
                : `${metrics.totalWorkouts} sesión${metrics.totalWorkouts !== 1 ? 'es' : ''}`}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--gray-400)', fontSize: 11.5 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} /> Hecho
              </span>
              {metrics.extraCount > 0 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)' }} /> Extra
                </span>
              )}
              {isCurrentWeek ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', opacity: 0.45 }} /> Plan
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--red)' }} /> Faltó
                </span>
              )}
            </div>
          </div>

          <div className="nrc-week-strip" style={{ margin: 0, padding: 0, border: 'none', background: 'transparent' }}>
            {dayBreakdown.map((d) => {
              const isCompleted = d.status === 'completed'
              const isMissed = d.status === 'missed'
              const isOverdue = d.status === 'overdue'
              const isPlannedPending = d.status === 'today_pending' || d.status === 'upcoming'
              const isExtra = d.status === 'extra'
              const showExtraDot = isExtra || (d.hasExtra && !isExtra)
              const showPlannedDot = isPlannedPending || isOverdue
              const hasAnyDot = isCompleted || showExtraDot || showPlannedDot || isMissed
              const dayNum = d.date ? new Date(d.date).getDate() : ''

              return (
                <div
                  key={d.dayName}
                  className={`nrc-week-day${d.isToday ? ' is-today' : ''}`}
                  style={{ cursor: 'default' }}
                >
                  <span className="nrc-week-day-letter">
                    {DAY_ABBR[d.dayName] || d.label.substring(0, 1)}
                  </span>
                  <span className="nrc-week-day-num">{dayNum}</span>
                  <span className="nrc-week-day-dots">
                    {isCompleted && (
                      <span
                        className="nrc-week-day-dot"
                        style={{ opacity: 1, background: 'var(--green)' }}
                      />
                    )}
                    {showExtraDot && (
                      <span
                        className="nrc-week-day-dot"
                        style={{ opacity: 1, background: 'var(--gold)' }}
                      />
                    )}
                    {showPlannedDot && (
                      <span className="nrc-week-day-dot is-workout-pending" />
                    )}
                    {isMissed && (
                      <span
                        className="nrc-week-day-dot"
                        style={{ opacity: 1, background: 'var(--red)' }}
                      />
                    )}
                    {!hasAnyDot && <span className="nrc-week-day-dot" />}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 2. Tira KPI Plana (.bento-kpi-grid nativa, sin cajas) */}
      <div className="bento-kpi-grid">
        <div className="bento-kpi-tile" style={{ padding: '14px 12px' }}>
          <div className="bento-kpi-top">
            <span>Adherencia</span>
            <Calendar size={13} />
          </div>
          <div className="bento-kpi-val" style={{ fontSize: 19 }}>
            {summary.hasRoutinePlan ? `${adherence.sessionAdherencePct}%` : `${metrics.totalWorkouts}`}
          </div>
          <div className="bento-kpi-foot">
            {summary.hasRoutinePlan
              ? (adherence.missedExercisesCount > 0 && !isCurrentWeek
                  ? `${adherence.missedExercisesCount} ejerc. faltantes`
                  : isCurrentWeek && adherence.remainingSessionsCount > 0
                    ? `Quedan ${adherence.remainingSessionsCount} días`
                    : `${adherence.completedExercisesCount} ejerc. hechos`)
              : 'Sesiones libres'}
          </div>
        </div>

        <div className="bento-kpi-tile" style={{ padding: '14px 12px' }}>
          <div className="bento-kpi-top">
            <span>Volumen</span>
            <Dumbbell size={13} />
          </div>
          <div className="bento-kpi-val" style={{ fontSize: 19 }}>
            {metrics.totalVolumeKg > 0 ? `${metrics.totalVolumeKg.toLocaleString('es-ES')}` : '--'}
            {metrics.totalVolumeKg > 0 && <span style={{ fontSize: 12, color: 'var(--gray-400)', fontWeight: 400 }}> kg</span>}
          </div>
          <div className="bento-kpi-foot">
            {metrics.totalSets} series
            {!isCurrentWeek && deltas.volumePct !== null && deltas.volumePct !== 0 && (
              <span style={{ color: deltas.volumePct > 0 ? 'var(--green)' : 'var(--red)', marginLeft: 4 }}>
                ({deltas.volumePct > 0 ? '+' : ''}{deltas.volumePct}%)
              </span>
            )}
          </div>
        </div>

        <div className="bento-kpi-tile" style={{ padding: '14px 12px' }}>
          <div className="bento-kpi-top">
            <span>Tiempo</span>
            <Clock size={13} />
          </div>
          <div className="bento-kpi-val" style={{ fontSize: 19 }}>
            {formatDuration(metrics.totalDurationMin)}
          </div>
          <div className="bento-kpi-foot">
            {metrics.totalCalories > 0 ? `${metrics.totalCalories} kcal quemadas` : 'Tiempo entrenado'}
          </div>
        </div>

        <div className="bento-kpi-tile" style={{ padding: '14px 12px' }}>
          <div className="bento-kpi-top">
            <span>Balance</span>
            <Flame size={13} />
          </div>
          <div
            className="bento-kpi-val"
            style={{
              fontSize: 16,
              color: nivelPillar?.status === 'up' ? 'var(--green)' : nivelPillar?.status === 'stable' ? 'var(--gold)' : 'var(--red)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {nivelPillar?.statusLabel || '--'}
          </div>
          <div className="bento-kpi-foot">
            {summary.targetRoutineName || 'Sin rutina fija'}
          </div>
        </div>
      </div>

      {/* 2.5 Cardio y actividades extra / entrenamientos cortos */}
      {hasCardioOrExtra && (
        <div className="dash-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <div className="card-title" style={{ margin: 0 }}>
              <Flame size={15} style={{ color: 'var(--gold)' }} />
              Cardio y actividades extra
            </div>
            <span style={{ fontSize: 12, color: 'var(--gray-400)', fontVariantNumeric: 'tabular-nums' }}>
              {cardio.sessionsCount} {cardio.sessionsCount === 1 ? 'sesión' : 'sesiones'} · {formatDuration(cardio.totalMinutes)}
              {deltas.hasPrevData && deltas.cardioMinutesDiff !== null && deltas.cardioMinutesDiff !== 0 && (
                <span style={{ color: deltas.cardioMinutesDiff > 0 ? 'var(--green)' : 'var(--red)', marginLeft: 5 }}>
                  ({deltas.cardioMinutesDiff > 0 ? '+' : ''}{deltas.cardioMinutesDiff}m)
                </span>
              )}
            </span>
          </div>

          {/* Resumen rápido de métricas cardio/extra */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 12.5, color: 'var(--gray-300)', marginBottom: 10 }}>
            {cardio.totalDistanceKm > 0 && (
              <span>
                <strong style={{ color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>{cardio.totalDistanceKm} km</strong>
                {deltas.hasPrevData && deltas.cardioDistanceDiffKm !== null && deltas.cardioDistanceDiffKm !== 0 && (
                  <span style={{ color: deltas.cardioDistanceDiffKm > 0 ? 'var(--green)' : 'var(--red)', marginLeft: 4, fontSize: 11.5 }}>
                    ({deltas.cardioDistanceDiffKm > 0 ? '+' : ''}{deltas.cardioDistanceDiffKm} km)
                  </span>
                )}
              </span>
            )}
            {cardio.avgPaceFormatted && (
              <span>
                Ritmo medio <strong style={{ color: 'var(--gold)', fontVariantNumeric: 'tabular-nums' }}>{cardio.avgPaceFormatted}</strong>
              </span>
            )}
            {cardio.avgSpeedKmh && (
              <span>
                Vel. media <strong style={{ color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>{cardio.avgSpeedKmh} km/h</strong>
              </span>
            )}
            {cardio.totalCalories > 0 && (
              <span>
                <strong style={{ color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>{cardio.totalCalories} kcal</strong>
              </span>
            )}
          </div>

          {cardio.byActivity.length > 0 && (
            <div className="chart-container" style={{ height: Math.max(70, cardio.byActivity.length * 40), marginBottom: 14 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cardio.byActivity}
                  layout="vertical"
                  margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="shortLabel"
                    tick={{ fill: '#8e8e99', fontSize: 11.5 }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} min`, 'Tiempo']}
                    cursor={{ fill: 'rgba(var(--gold-rgb), 0.08)' }}
                    contentStyle={{
                      backgroundColor: 'var(--gray-900)',
                      border: '1px solid var(--card-border-hover)',
                      borderRadius: '12px',
                      color: 'var(--white)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="minutes" fill="var(--gold)" radius={[0, 6, 6, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Desglose por tipo de actividad (caminata, bici, HIIT, vídeo, etc.) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(cardio.byActivity || []).map((act) => (
              <div
                key={act.type}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 12.5,
                  padding: '6px 0',
                  borderTop: '1px solid var(--card-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span style={{ color: 'var(--gold)', display: 'inline-flex', flexShrink: 0 }}>
                    {getActivityIcon(act.type, 14)}
                  </span>
                  <span style={{ color: 'var(--white)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {act.label}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--gray-500)', flexShrink: 0 }}>
                    {act.count > 1 ? `×${act.count}` : act.dominantIntensityLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gray-400)', fontSize: 12, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                  <span style={{ color: 'var(--white)', fontWeight: 500 }}>{formatDuration(act.minutes)}</span>
                  {act.distanceKm > 0 && <span>· {act.distanceKm} km</span>}
                  {act.avgPaceFormatted && (act.type === 'running' || act.type === 'walking') && (
                    <span style={{ color: 'var(--gold)' }}>· {act.avgPaceFormatted}</span>
                  )}
                  {act.avgSpeedKmh && act.type === 'cycling' && (
                    <span style={{ color: 'var(--gold)' }}>· {act.avgSpeedKmh} km/h</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Impacto semanal iOS 26 (Radar + 4 sub-tiles limpios + Músculos + Acciones) */}
      <div className="dash-section">
        <div className="card-title" style={{ marginBottom: 8 }}>
          <Activity size={15} />
          Impacto semanal
        </div>

        <div className="chart-container" style={{ height: 196, marginBottom: 14 }}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} outerRadius="70%">
              <PolarGrid stroke="var(--card-border)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#8e8e99', fontSize: 11.5 }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar dataKey="value" stroke="var(--gold)" fill="var(--gold)" fillOpacity={0.28} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Grid 2x2 de sub-tiles sin bordes ni colisiones */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {pillars.map((p) => {
            const PillarIcon = PILLAR_ICONS[p.key] || Activity
            const color = p.status === 'up' ? 'var(--green)' : p.status === 'stable' ? 'var(--gold)' : 'var(--red)'
            const TrendIcon = p.status === 'up' ? TrendingUp : p.status === 'stable' ? Minus : TrendingDown
            return (
              <div
                key={p.key}
                style={{
                  background: 'var(--surface-subtle)',
                  borderRadius: 16,
                  padding: '12px 13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--gray-400)', fontWeight: 500 }}>
                  <PillarIcon size={13} style={{ color, flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.label}
                  </span>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 15, fontWeight: 600, color, letterSpacing: '-0.015em' }}>
                  <TrendIcon size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.statusLabel}
                  </span>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--gray-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.detail}
                </span>
              </div>
            )
          })}
        </div>

        {/* Músculos trabajados y pendientes en pills limpias sin bordes punteados */}
        {(musclesTrained.length > 0 || musclesMissed.length > 0 || (isCurrentWeek && musclesUpcoming.length > 0)) && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '0.5px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {musclesTrained.slice(0, 6).map((m) => (
              <span
                key={m.name}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 500,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: 'var(--surface-subtle)',
                  color: 'var(--white)',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.isCardio ? 'var(--gold)' : 'var(--green)' }} />
                {m.name}{' '}
                <span style={{ color: 'var(--gray-400)', fontVariantNumeric: 'tabular-nums' }}>
                  {m.isCardio ? `${m.cardioMinutes || 0}m` : `${m.sets}s`}
                </span>
              </span>
            ))}
            {musclesMissed.map((m) => (
              <span
                key={m}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 500,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: isCurrentWeek ? 'rgba(245, 158, 11, 0.10)' : 'rgba(255, 69, 58, 0.10)',
                  color: isCurrentWeek ? '#D97706' : 'var(--red)',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: isCurrentWeek ? '#F59E0B' : 'var(--red)' }} />
                {m} <span style={{ fontSize: 11, opacity: 0.78 }}>{isCurrentWeek ? 'pend.' : 'sin hacer'}</span>
              </span>
            ))}
          </div>
        )}

        {typeof onOpenMuscleMap === 'function' && (musclesTrained.length > 0 || musclesMissed.length > 0) && (
          <button type="button" onClick={onOpenMuscleMap} className="card-cta" style={{ marginTop: 14 }}>
            <Dumbbell className="w-4 h-4" />
            <span>Ver mapa muscular completo</span>
            <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
          </button>
        )}

        {/* Desglose compacto de días faltantes (sin caja roja) */}
        {missedDays.length > 0 && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--card-border)' }}>
            <button
              type="button"
              onClick={() => setShowMissedDetails((p) => !p)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '2px 0',
                background: 'none',
                border: 'none',
                color: 'var(--gray-300)',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span>
                {isCurrentWeek
                  ? `${missedDays.length} ${missedDays.length === 1 ? 'sesión en cola / atrasada' : 'sesiones en cola / atrasadas'} (${adherence.missedExercisesCount} ejerc.)`
                  : `${missedDays.length} ${missedDays.length === 1 ? 'sesión no realizada' : 'sesiones no realizadas'} (${adherence.missedExercisesCount} ejerc. faltantes)`}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--gold)' }}>
                {showMissedDetails ? 'Ocultar' : 'Detalle'}
                {showMissedDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </span>
            </button>

            {showMissedDetails && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {missedDays.map((md) => (
                  <div key={md.dayName} style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: 'var(--white)', fontWeight: 500 }}>
                        {md.label}
                        {md.isDisplacedToday && (
                          <span style={{ color: 'var(--gold)', fontWeight: 500, fontSize: 11.5 }}> · en cola</span>
                        )}
                        {md.muscleGroups.length > 0 && (
                          <span style={{ color: 'var(--gray-400)', fontWeight: 400 }}> · {md.muscleGroups.join(', ')}</span>
                        )}
                      </span>
                      <span style={{ color: 'var(--gray-500)', fontSize: 11.5 }}>
                        {md.missedExercisesCount} ejerc.
                      </span>
                    </div>
                    {md.missedExercisesNames.length > 0 && (
                      <div style={{ color: 'var(--gray-500)', fontSize: 11.5, marginTop: 1 }}>
                        {md.missedExercisesNames.slice(0, 4).join(' · ')}
                        {md.missedExercisesNames.length > 4 ? ` · +${md.missedExercisesNames.length - 4}` : ''}
                      </div>
                    )}
                  </div>
                ))}
                {!isCurrentWeek && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--gray-500)', marginTop: 2 }}>
                    <Lock size={11} />
                    <span>Semana finalizada · registro cerrado</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Informe de desempeño (IA) — teaser compacto; el detalle vive en un bottom sheet */}
      {(aiLoading || aiAnalysis) && (
        <div className="dash-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
            <div className="card-title" style={{ margin: 0 }}>
              <Sparkles size={15} style={{ color: 'var(--gold)' }} />
              Informe de rendimiento
            </div>
            {aiLoading && (
              <span style={{ fontSize: 11.5, color: 'var(--gold)' }}>Analizando datos...</span>
            )}
          </div>

          {aiLoading && !aiAnalysis ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              <div style={{ height: 12, borderRadius: 6, background: 'var(--surface-subtle)', width: '92%' }} />
              <div style={{ height: 12, borderRadius: 6, background: 'var(--surface-subtle)', width: '78%' }} />
              <div style={{ height: 12, borderRadius: 6, background: 'var(--surface-subtle)', width: '64%' }} />
            </div>
          ) : aiAnalysis ? (
            <>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gray-400)', lineHeight: 1.5 }}>
                {aiHighlightsCount} logro{aiHighlightsCount !== 1 ? 's' : ''} destacado{aiHighlightsCount !== 1 ? 's' : ''}
                {aiRisksCount > 0 ? ` · ${aiRisksCount} alerta${aiRisksCount !== 1 ? 's' : ''}` : ''}
                {aiRecsCount > 0 ? ` · ${aiRecsCount} acción${aiRecsCount !== 1 ? 'es' : ''} recomendada${aiRecsCount !== 1 ? 's' : ''}` : ''}
              </p>
              <button type="button" onClick={() => setShowAiSheet(true)} className="card-cta">
                <Sparkles className="w-4 h-4" />
                <span>Ver informe completo</span>
                <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
              </button>
            </>
          ) : null}
        </div>
      )}

      <WeeklyAiReportSheet
        open={showAiSheet}
        onClose={() => setShowAiSheet(false)}
        aiAnalysis={aiAnalysis}
      />
    </div>
  )
}
