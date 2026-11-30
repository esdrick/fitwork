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
  Lock,
} from 'lucide-react'
import { formatDuration } from '@/services/workouts'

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

export default function WeeklySummaryCard({ summary }) {
  const [showMissedDetails, setShowMissedDetails] = useState(false)

  if (!summary) return null

  const accent = TIER_COLORS[summary.tier] || 'var(--gold)'
  const {
    isCurrentWeek,
    adherence,
    metrics,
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

  return (
    <div>
      {/* 1. Veredicto compacto + Calendario 7 días (plano) */}
      <div className="dash-section" style={{ paddingTop: 14, paddingBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}>
          <ScoreRing score={summary.score} color={accent} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <span style={{
                fontSize: 11,
                fontWeight: 600,
                color: accent,
                letterSpacing: '0.02em',
              }}>
                {verdict.badge}
              </span>
            </div>
            <h2 style={{
              margin: 0,
              fontFamily: 'var(--font)',
              fontSize: 17,
              fontWeight: 500,
              color: 'var(--white)',
              lineHeight: 1.25,
              letterSpacing: '-0.01em',
            }}>
              {verdict.title}
            </h2>
          </div>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--gray-400)', lineHeight: 1.5 }}>
          {verdict.summary}
        </p>

        {/* Encabezado sutil del calendario de 7 días */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8, fontSize: 12 }}>
          <span style={{ color: 'var(--gray-400)' }}>
            {summary.hasRoutinePlan
              ? `${adherence.completedSessionsCount} de ${adherence.plannedSessionsCount} sesiones`
              : `${metrics.totalWorkouts} sesión${metrics.totalWorkouts !== 1 ? 'es' : ''}`}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--gray-400)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} /> Hecho
            </span>
            {isCurrentWeek ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', opacity: 0.7 }} /> Plan
              </span>
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--red)' }} /> Faltó
              </span>
            )}
          </div>
        </div>

        {/* Tira nativa .calendar-grid idéntica a Dashboard */}
        <div className="calendar-grid">
          {dayBreakdown.map((d) => {
            const isCompleted = d.status === 'completed'
            const isMissed = d.status === 'missed'
            const isOverdue = d.status === 'overdue'
            const isPlannedPending = d.status === 'today_pending' || d.status === 'upcoming'
            const isExtra = d.status === 'extra'
            const dayNum = d.date ? new Date(d.date).getDate() : ''

            return (
              <div
                key={d.dayName}
                className={`calendar-day ${d.isToday ? 'today' : ''}`}
                style={
                  isMissed
                    ? { borderColor: 'rgba(255, 69, 58, 0.35)' }
                    : isCompleted
                      ? { borderColor: 'rgba(48, 209, 88, 0.35)' }
                      : undefined
                }
              >
                <p className="calendar-day-label">{d.label.substring(0, 2)}</p>
                <p className="calendar-day-number">{dayNum}</p>
                <div className="calendar-dots">
                  {(isCompleted || isExtra) && <div className="calendar-dot workout" />}
                  {(isPlannedPending || isOverdue) && <div className="calendar-dot pending" />}
                  {isMissed && (
                    <div
                      className="calendar-dot"
                      style={{ background: 'var(--red)' }}
                    />
                  )}
                </div>
              </div>
            )
          })}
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

      {/* 3. Impacto (filas limpias 2x2) + Músculos + Días faltantes desplegables */}
      <div className="dash-section" style={{ padding: '18px 0' }}>
        <div className="card-title" style={{ marginBottom: 12 }}>
          <Activity size={15} />
          Impacto semanal
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px 20px' }}>
          {pillars.map((p) => {
            const PillarIcon = PILLAR_ICONS[p.key] || Activity
            const color = p.status === 'up' ? 'var(--green)' : p.status === 'stable' ? 'var(--gold)' : 'var(--red)'
            const TrendIcon = p.status === 'up' ? TrendingUp : p.status === 'stable' ? Minus : TrendingDown
            return (
              <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, color: 'var(--white)', fontWeight: 500 }}>
                    <PillarIcon size={13} style={{ color: 'var(--gray-400)', flexShrink: 0 }} />
                    {p.label}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 500, color, whiteSpace: 'nowrap' }}>
                    <TrendIcon size={11} />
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

        {/* Músculos trabajados y sin estímulo en una sola tira limpia */}
        {(musclesTrained.length > 0 || musclesMissed.length > 0 || (isCurrentWeek && musclesUpcoming.length > 0)) && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--card-border)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {musclesTrained.slice(0, 6).map((m) => (
              <span
                key={m.name}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  padding: '4px 9px',
                  borderRadius: 999,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--card-border)',
                  color: 'var(--white)',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />
                {m.name} <span style={{ color: 'var(--gray-400)', fontVariantNumeric: 'tabular-nums' }}>{m.sets}s</span>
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
                  padding: '4px 9px',
                  borderRadius: 999,
                  background: 'transparent',
                  border: '1px dashed var(--card-border)',
                  color: 'var(--gray-400)',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: isCurrentWeek ? '#F59E0B' : 'var(--red)' }} />
                {m} <span style={{ fontSize: 11, color: 'var(--gray-500)' }}>{isCurrentWeek ? 'pend.' : 'sin hacer'}</span>
              </span>
            ))}
          </div>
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
                  ? `${missedDays.length} ${missedDays.length === 1 ? 'sesión atrasada' : 'sesiones atrasadas'} (${adherence.missedExercisesCount} ejerc.)`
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
    </div>
  )
}
