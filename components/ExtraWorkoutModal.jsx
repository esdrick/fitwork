'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  X, Flame, Clock, MapPin, Video, Star, Sparkles,
  RotateCcw, Edit3, Check, ExternalLink, Calendar,
  Footprints, Bike, PlayCircle, Zap, Waves, Trophy, Heart, Activity, Trash2,
  Dumbbell, ChevronDown, ChevronUp
} from 'lucide-react'
import { workoutService } from '@/services/workouts'
import {
  ACTIVITY_TYPES,
  INTENSITY_LEVELS,
  DEFAULT_WEIGHT_KG,
  calculateCaloriesBurned,
  formatPace,
  getActivityMeta,
  getYouTubeThumbnail,
} from '@/lib/calories'

export function getActivityIcon(activityType, size = 16) {
  switch (activityType) {
    case 'running':
      return <Footprints size={size} />
    case 'walking':
      return <Footprints size={size} />
    case 'cycling':
      return <Bike size={size} />
    case 'video':
      return <PlayCircle size={size} />
    case 'hiit':
      return <Zap size={size} />
    case 'functional':
      return <Dumbbell size={size} />
    case 'swimming':
      return <Waves size={size} />
    case 'sport':
      return <Trophy size={size} />
    case 'mobility':
      return <Heart size={size} />
    default:
      return <Activity size={size} />
  }
}

function getFavoritesKey(userId) {
  return `fitwork_extra_favorites_${userId || 'anon'}`
}

export function loadExtraFavorites(userId) {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(getFavoritesKey(userId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveExtraFavorites(userId, list) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(getFavoritesKey(userId), JSON.stringify(list.slice(0, 20)))
  } catch {}
}

function toLocalDateInput(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0]
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function ExtraWorkoutModal({
  isOpen,
  onClose,
  onSaved,
  userId,
  weightKg = DEFAULT_WEIGHT_KG,
  initialWorkout = null,
  defaultDate = null,
}) {
  const isEditing = Boolean(initialWorkout?.id)

  const [activityType, setActivityType] = useState('running')
  const [title, setTitle] = useState('')
  const [dateStr, setDateStr] = useState(toLocalDateInput(defaultDate))
  const [durationMinutes, setDurationMinutes] = useState('30')
  const [distanceKm, setDistanceKm] = useState('')
  const [intensity, setIntensity] = useState('moderate')
  const [videoUrl, setVideoUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [manualCalories, setManualCalories] = useState('')
  const [isManualCalories, setIsManualCalories] = useState(false)
  const [saveAsFavorite, setSaveAsFavorite] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [favorites, setFavorites] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setFavorites(loadExtraFavorites(userId))
    setError('')

    if (initialWorkout) {
      setActivityType(initialWorkout.activity_type || 'other')
      setTitle(initialWorkout.title || '')
      setDateStr(toLocalDateInput(initialWorkout.date))
      setDurationMinutes(initialWorkout.duration_minutes ? String(initialWorkout.duration_minutes) : '30')
      setDistanceKm(initialWorkout.distance_km ? String(initialWorkout.distance_km) : '')
      setIntensity(initialWorkout.intensity || 'moderate')
      setVideoUrl(initialWorkout.video_url || '')
      setNotes(initialWorkout.notes || '')
      if (initialWorkout.calories_is_manual && initialWorkout.calories_burned) {
        setIsManualCalories(true)
        setManualCalories(String(initialWorkout.calories_burned))
      } else {
        setIsManualCalories(false)
        setManualCalories('')
      }
      setSaveAsFavorite(false)
      setShowAdvanced(Boolean(initialWorkout.title || initialWorkout.video_url || initialWorkout.notes))
    } else {
      setActivityType('running')
      setTitle('')
      setDateStr(toLocalDateInput(defaultDate))
      setDurationMinutes('30')
      setDistanceKm('')
      setIntensity('moderate')
      setVideoUrl('')
      setNotes('')
      setIsManualCalories(false)
      setManualCalories('')
      setSaveAsFavorite(false)
      setShowAdvanced(false)
    }
  }, [isOpen, initialWorkout, defaultDate, userId])

  const activityMeta = useMemo(() => getActivityMeta(activityType), [activityType])

  const calcResult = useMemo(() => {
    return calculateCaloriesBurned({
      activityType,
      durationMinutes: parseFloat(durationMinutes) || 0,
      distanceKm: parseFloat(distanceKm) || 0,
      intensity,
      weightKg,
    })
  }, [activityType, durationMinutes, distanceKm, intensity, weightKg])

  const finalCalories = isManualCalories
    ? (parseInt(manualCalories, 10) || 0)
    : calcResult.calories

  const ytThumb = useMemo(() => getYouTubeThumbnail(videoUrl), [videoUrl])

  if (!isOpen) return null

  const applyFavorite = (fav) => {
    setActivityType(fav.activity_type || 'other')
    setTitle(fav.title || '')
    setDurationMinutes(fav.duration_minutes ? String(fav.duration_minutes) : '30')
    setDistanceKm(fav.distance_km ? String(fav.distance_km) : '')
    setIntensity(fav.intensity || 'moderate')
    setVideoUrl(fav.video_url || '')
    setNotes(fav.notes || '')
    if (fav.calories_is_manual && fav.calories_burned) {
      setIsManualCalories(true)
      setManualCalories(String(fav.calories_burned))
    } else {
      setIsManualCalories(false)
      setManualCalories('')
    }
  }

  const removeFavorite = (favId, e) => {
    e.stopPropagation()
    const next = favorites.filter(f => f.id !== favId)
    setFavorites(next)
    saveExtraFavorites(userId, next)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const mins = parseInt(durationMinutes, 10)
    if (!mins || mins <= 0) {
      setError('Introduce una duración válida en minutos')
      return
    }

    const dist = distanceKm !== '' ? parseFloat(distanceKm) : null
    if (dist !== null && (isNaN(dist) || dist < 0)) {
      setError('La distancia debe ser un número positivo')
      return
    }

    setSaving(true)
    setError('')

    const resolvedTitle = title.trim() || (
      dist && dist > 0
        ? `${activityMeta.defaultTitle} ${dist} km`
        : `${activityMeta.defaultTitle} ${mins} min`
    )

    // Preserve current time if today, otherwise noon local
    const now = new Date()
    const todayStr = toLocalDateInput(now.toISOString())
    let isoDate
    if (dateStr === todayStr) {
      isoDate = now.toISOString()
    } else {
      const [y, m, d] = dateStr.split('-').map(Number)
      isoDate = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).toISOString()
    }

    const payload = {
      routine_id: null,
      is_extra: true,
      title: resolvedTitle,
      activity_type: activityType,
      duration_minutes: mins,
      distance_km: dist && dist > 0 ? dist : null,
      intensity,
      video_url: videoUrl.trim() || null,
      calories_burned: finalCalories,
      calories_is_manual: isManualCalories,
      notes: notes.trim(),
      date: isoDate,
      exercises: [],
    }

    try {
      let saved
      if (isEditing) {
        saved = await workoutService.update(initialWorkout.id, payload)
      } else {
        saved = await workoutService.create(payload)
      }

      if (saveAsFavorite) {
        const newFav = {
          id: `${Date.now()}`,
          title: resolvedTitle,
          activity_type: activityType,
          duration_minutes: mins,
          distance_km: dist && dist > 0 ? dist : null,
          intensity,
          video_url: videoUrl.trim() || null,
          calories_burned: isManualCalories ? finalCalories : null,
          calories_is_manual: isManualCalories,
          notes: notes.trim(),
        }
        const deduped = favorites.filter(
          f => !(f.title === newFav.title && f.activity_type === newFav.activity_type)
        )
        const nextFavs = [newFav, ...deduped]
        setFavorites(nextFavs)
        saveExtraFavorites(userId, nextFavs)
      }

      onSaved?.(saved)
      onClose()
    } catch (err) {
      setError(err?.message || 'Error al guardar la actividad')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--card-bg)',
          border: '1px solid var(--card-border)',
          borderRadius: 18,
          padding: 20,
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--gold-tint)',
              border: '1px solid var(--gold-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--gold)',
            }}>
              <Flame size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--white)' }}>
                {isEditing ? 'Editar actividad extra' : 'Registrar actividad extra'}
              </h3>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--gray-400)' }}>
                Suma a tu día, estadísticas y calorías quemadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--card-border)',
              borderRadius: 8,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--gray-400)',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Favoritos guardados */}
        {!isEditing && favorites.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.8px', color: 'var(--gray-400)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Star size={12} style={{ color: 'var(--gold)' }} />
              TUS FAVORITOS (1 CLIC)
            </div>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
              {favorites.map(fav => (
                <div
                  key={fav.id}
                  onClick={() => applyFavorite(fav)}
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 10px',
                    borderRadius: 999,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--gold-border)',
                    color: 'var(--white)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ color: 'var(--gold)', display: 'flex' }}>
                    {getActivityIcon(fav.activity_type, 13)}
                  </span>
                  <span>{fav.title}</span>
                  <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>{fav.duration_minutes}m</span>
                  <button
                    type="button"
                    onClick={(e) => removeFavorite(fav.id, e)}
                    title="Quitar favorito"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--gray-500)',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Selector de actividad compacto */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-400)', marginBottom: 6 }}>
              TIPO DE ACTIVIDAD
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
              {ACTIVITY_TYPES.map(act => {
                const selected = activityType === act.id
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActivityType(act.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      padding: '8px 2px',
                      borderRadius: 10,
                      background: selected ? 'var(--gold-tint)' : 'var(--surface-subtle)',
                      border: `1px solid ${selected ? 'var(--gold)' : 'var(--card-border)'}`,
                      color: selected ? 'var(--gold)' : 'var(--gray-300)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span style={{ display: 'flex' }}>{getActivityIcon(act.id, 16)}</span>
                    <span style={{ fontSize: 10, fontWeight: selected ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                      {act.shortLabel}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Fila unificada de métricas principales (Mismo alto, simétricas) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: activityMeta.supportsDistance ? '1fr 1fr 1.15fr' : '1.2fr 1fr',
            gap: 8,
          }}>
            {/* Duración */}
            <div style={{
              padding: '8px 12px',
              borderRadius: 12,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--card-border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              minHeight: 56,
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                <Clock size={11} style={{ color: 'var(--gold)' }} />
                DURACIÓN
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <input
                  type="number"
                  min="1"
                  max="600"
                  required
                  value={durationMinutes}
                  onChange={e => setDurationMinutes(e.target.value)}
                  placeholder="30"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--white)',
                    fontSize: 16,
                    fontWeight: 700,
                    width: '100%',
                    outline: 'none',
                    padding: 0,
                    fontFamily: 'inherit',
                  }}
                />
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-400)' }}>min</span>
              </div>
            </div>

            {/* Distancia (si aplica) */}
            {activityMeta.supportsDistance && (
              <div style={{
                padding: '8px 12px',
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--card-border)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                minHeight: 56,
              }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                  <MapPin size={11} style={{ color: 'var(--gold)' }} />
                  DISTANCIA
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="500"
                    value={distanceKm}
                    onChange={e => setDistanceKm(e.target.value)}
                    placeholder="0"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--white)',
                      fontSize: 16,
                      fontWeight: 700,
                      width: '100%',
                      outline: 'none',
                      padding: 0,
                      fontFamily: 'inherit',
                    }}
                  />
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-400)' }}>km</span>
                </div>
              </div>
            )}

            {/* Fecha */}
            <div style={{
              padding: '8px 12px',
              borderRadius: 12,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--card-border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              minHeight: 56,
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                <Calendar size={11} style={{ color: 'var(--gold)' }} />
                FECHA
              </div>
              <input
                type="date"
                value={dateStr}
                onChange={e => setDateStr(e.target.value)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--white)',
                  fontSize: 12,
                  fontWeight: 600,
                  width: '100%',
                  outline: 'none',
                  padding: 0,
                  fontFamily: 'inherit',
                  colorScheme: 'dark',
                }}
              />
            </div>
          </div>

          {/* Ritmo y velocidad si hay distancia */}
          {calcResult.speedKmh !== null && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 12px',
              borderRadius: 8,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--card-border)',
              fontSize: 11,
              color: 'var(--gray-300)',
            }}>
              <span>Ritmo: <strong style={{ color: 'var(--gold)' }}>{formatPace(calcResult.paceMinPerKm)}</strong></span>
              <span>Velocidad: <strong style={{ color: 'var(--white)' }}>{calcResult.speedKmh} km/h</strong></span>
            </div>
          )}

          {/* Intensidad percibida (Segmented control compacto) */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-400)', marginBottom: 5 }}>
              INTENSIDAD
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 4,
              background: 'var(--surface-subtle)',
              padding: 3,
              borderRadius: 10,
              border: '1px solid var(--card-border)',
            }}>
              {INTENSITY_LEVELS.map(lvl => {
                const active = intensity === lvl.id
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setIntensity(lvl.id)}
                    style={{
                      padding: '6px 2px',
                      borderRadius: 7,
                      fontSize: 11,
                      fontWeight: active ? 700 : 500,
                      background: active ? 'var(--gold)' : 'transparent',
                      color: active ? '#000' : 'var(--gray-300)',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {lvl.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Bloque de Calorías Quemadas */}
          <div style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--surface-subtle)',
            border: '1px solid var(--card-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gold)' }}>
                <Flame size={12} />
                CALORÍAS ESTIMADAS
              </div>
              {isManualCalories ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 2 }}>
                  <input
                    type="number"
                    min="0"
                    max="10000"
                    value={manualCalories}
                    onChange={e => setManualCalories(e.target.value)}
                    className="input"
                    style={{ width: 90, height: 32, fontSize: 16, fontWeight: 700, color: 'var(--gold)', padding: '2px 8px' }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--gray-300)' }}>kcal (manual)</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
                  <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--white)', fontFamily: 'var(--font-display)' }}>
                    ~{calcResult.calories}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gold)' }}>kcal</span>
                  <span style={{ fontSize: 10, color: 'var(--gray-400)', marginLeft: 4 }}>
                    ({calcResult.weightUsed} kg · MET {calcResult.met})
                  </span>
                </div>
              )}
            </div>

            <div>
              {isManualCalories ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsManualCalories(false)
                    setManualCalories('')
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 8,
                    color: 'var(--gold)',
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '5px 8px',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={11} /> Auto
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsManualCalories(true)
                    setManualCalories(String(calcResult.calories || 0))
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 8,
                    color: 'var(--gray-300)',
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '5px 8px',
                    cursor: 'pointer',
                  }}
                >
                  <Edit3 size={11} /> Manual
                </button>
              )}
            </div>
          </div>

          {/* Expander para detalles opcionales (título, vídeo, notas) */}
          <div style={{
            borderRadius: 12,
            border: '1px solid var(--card-border)',
            background: 'var(--surface-subtle)',
            overflow: 'hidden',
          }}>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{
                width: '100%',
                padding: '9px 12px',
                background: 'transparent',
                border: 'none',
                color: 'var(--gray-300)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Video size={13} style={{ color: 'var(--gold)' }} />
                Más detalles (título personalizado, vídeo, notas)
                {(videoUrl || notes || title) && (
                  <span style={{
                    padding: '1px 5px',
                    borderRadius: 999,
                    fontSize: 9,
                    fontWeight: 700,
                    background: 'var(--gold-tint)',
                    color: 'var(--gold)',
                    border: '1px solid var(--gold-border)',
                  }}>
                    Con datos
                  </span>
                )}
              </span>
              <ChevronDown size={14} style={{ transform: showAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>

            {showAdvanced && (
              <div style={{
                padding: '10px 12px',
                borderTop: '1px solid var(--card-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}>
                {/* Título opcional */}
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 700, letterSpacing: '0.5px', color: 'var(--gray-400)', marginBottom: 3 }}>
                    TÍTULO PERSONALIZADO (OPCIONAL)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder={`Por defecto: ${activityMeta.defaultTitle}`}
                    className="input"
                    style={{ width: '100%', height: 34, fontSize: 12 }}
                  />
                </div>

                {/* Enlace de vídeo opcional */}
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 700, letterSpacing: '0.5px', color: 'var(--gray-400)', marginBottom: 3 }}>
                    ENLACE DE VÍDEO (YOUTUBE)
                  </label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={e => setVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="input"
                    style={{ width: '100%', height: 34, fontSize: 12 }}
                  />
                  {ytThumb && (
                    <a
                      href={videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        marginTop: 6,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: 6,
                        borderRadius: 8,
                        background: 'var(--card-bg)',
                        border: '1px solid var(--card-border)',
                        textDecoration: 'none',
                        color: 'var(--white)',
                      }}
                    >
                      <img
                        src={ytThumb}
                        alt="Miniatura de YouTube"
                        style={{ width: 60, height: 34, objectFit: 'cover', borderRadius: 4 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 600 }}>Vídeo vinculado</div>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {videoUrl}
                        </div>
                      </div>
                      <ExternalLink size={12} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    </a>
                  )}
                </div>

                {/* Notas opcionales */}
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 700, letterSpacing: '0.5px', color: 'var(--gray-400)', marginBottom: 3 }}>
                    NOTAS (OPCIONAL)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Sensaciones, ruta, etc..."
                    className="input"
                    style={{ width: '100%', resize: 'none', fontSize: 12, padding: '6px 8px' }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Guardar como favorito */}
          {!isEditing && (
            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 11,
              color: 'var(--gray-300)',
              cursor: 'pointer',
              userSelect: 'none',
            }}>
              <input
                type="checkbox"
                checked={saveAsFavorite}
                onChange={e => setSaveAsFavorite(e.target.checked)}
                style={{ accentColor: 'var(--gold)', width: 14, height: 14 }}
              />
              <Star size={12} style={{ color: 'var(--gold)' }} />
              Guardar en favoritos para repetir con 1 clic
            </label>
          )}

          {error && (
            <div style={{
              padding: '6px 10px',
              borderRadius: 8,
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.35)',
              color: '#f87171',
              fontSize: 11,
            }}>
              {error}
            </div>
          )}

          {/* Botones de acción */}
          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ flex: 1, height: 38, fontSize: 12 }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn"
              style={{ flex: 2, height: 38, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Check size={15} />
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Registrar actividad'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
