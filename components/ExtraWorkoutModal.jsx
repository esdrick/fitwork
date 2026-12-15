'use client'

import { useState, useEffect, useMemo } from 'react'
import { Drawer } from 'vaul'
import {
  X, Star,
  ExternalLink,
  Footprints, Bike, PlayCircle, Zap, Waves, Trophy, Heart, Activity, Trash2,
  Dumbbell, ChevronDown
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
  container = null,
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
      distanceKm: parseFloat(String(distanceKm).replace(',', '.')) || 0,
      intensity,
      weightKg,
    })
  }, [activityType, durationMinutes, distanceKm, intensity, weightKg])

  const finalCalories = isManualCalories
    ? (parseInt(manualCalories, 10) || 0)
    : calcResult.calories

  const ytThumb = useMemo(() => getYouTubeThumbnail(videoUrl), [videoUrl])

  const paceColumn = useMemo(() => {
    if (calcResult.speedKmh === null) return null
    if (activityType === 'cycling') {
      return { value: calcResult.speedKmh, label: 'KM/H' }
    }
    return { value: formatPace(calcResult.paceMinPerKm).replace(' min/km', ''), label: 'MIN/KM' }
  }, [calcResult, activityType])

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

    const normalizedDistStr = String(distanceKm).trim().replace(',', '.')
    const dist = normalizedDistStr !== '' ? parseFloat(normalizedDistStr) : null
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

  const metricColumns = [
    {
      key: 'duration',
      label: 'MIN',
      input: (
        <input
          type="number"
          min="1"
          max="600"
          required
          value={durationMinutes}
          onChange={e => setDurationMinutes(e.target.value)}
          placeholder="30"
          className="extra-sheet-metric-input"
        />
      ),
    },
    activityMeta.supportsDistance && {
      key: 'distance',
      label: 'KM',
      input: (
        <input
          type="text"
          inputMode="decimal"
          value={distanceKm}
          onChange={e => {
            const val = e.target.value
            if (/^[0-9]*[.,]?[0-9]*$/.test(val)) setDistanceKm(val)
          }}
          placeholder="0"
          className="extra-sheet-metric-input"
        />
      ),
    },
    paceColumn && {
      key: 'pace',
      label: paceColumn.label,
      input: <span className="extra-sheet-metric-value">{paceColumn.value}</span>,
    },
  ].filter(Boolean)

  return (
    <Drawer.Root open={isOpen} onOpenChange={(next) => { if (!next) onClose?.() }} container={container}>
      <Drawer.Portal>
        <Drawer.Overlay className="extra-sheet-overlay" />
        <Drawer.Content className="extra-sheet-content" aria-describedby={undefined}>
          <div className="extra-sheet-handle-bar">
            <div className="extra-sheet-handle" />
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="extra-sheet-close">
            <X size={18} strokeWidth={1.75} />
          </button>

          {/* Header */}
          <div className="extra-sheet-header">
            <div style={{ minWidth: 0 }}>
              <Drawer.Title className="extra-sheet-title">
                {isEditing ? 'Editar actividad extra' : 'Registrar actividad extra'}
              </Drawer.Title>
              <Drawer.Description className="extra-sheet-subtitle">
                Suma a tu día y a tus calorías quemadas
              </Drawer.Description>
            </div>
          </div>

          <div className="extra-sheet-body">
            {/* Favoritos guardados */}
            {!isEditing && favorites.length > 0 && (
              <div className="extra-sheet-section">
                <div className="extra-sheet-label extra-sheet-label-inline">
                  <Star size={11} className="extra-sheet-accent-icon" />
                  Tus favoritos
                </div>
                <div className="extra-sheet-chip-row">
                  {favorites.map(fav => (
                    <div
                      key={fav.id}
                      onClick={() => applyFavorite(fav)}
                      className="extra-sheet-fav-chip"
                    >
                      <span className="extra-sheet-accent-icon" style={{ display: 'flex' }}>
                        {getActivityIcon(fav.activity_type, 13)}
                      </span>
                      <span>{fav.title}</span>
                      <span className="extra-sheet-fav-dur">{fav.duration_minutes}m</span>
                      <button
                        type="button"
                        onClick={(e) => removeFavorite(fav.id, e)}
                        title="Quitar favorito"
                        className="extra-sheet-fav-remove"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form id="extra-activity-form" onSubmit={handleSubmit} noValidate className="extra-sheet-form">
              {/* 1. Selector de actividad */}
              <div className="extra-sheet-block">
                <div className="extra-sheet-label">Tipo de actividad</div>
                <div className="extra-sheet-chip-row">
                  {ACTIVITY_TYPES.map(act => {
                    const selected = activityType === act.id
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setActivityType(act.id)}
                        className={selected ? 'extra-sheet-act-chip extra-sheet-act-chip-active' : 'extra-sheet-act-chip'}
                      >
                        <span className="extra-sheet-act-icon">{getActivityIcon(act.id, 14)}</span>
                        {act.shortLabel}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 2. Métricas protagonistas: Duración / Distancia / Ritmo */}
              <div className="extra-sheet-metrics">
                {metricColumns.map(col => (
                  <div key={col.key} className="extra-sheet-metric-item">
                    <div className="extra-sheet-metric-top">
                      {col.input}
                    </div>
                    <div className="extra-sheet-metric-label">{col.label}</div>
                  </div>
                ))}
              </div>

              {/* 3. Intensidad: mismos chips deportivos que tipo de actividad */}
              <div className="extra-sheet-block">
                <div className="extra-sheet-label">Intensidad</div>
                <div className="extra-sheet-intensity-grid" role="radiogroup" aria-label="Intensidad">
                  {INTENSITY_LEVELS.map(lvl => {
                    const active = intensity === lvl.id
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setIntensity(lvl.id)}
                        className={active ? 'extra-sheet-act-chip extra-sheet-act-chip-active extra-sheet-intensity-chip' : 'extra-sheet-act-chip extra-sheet-intensity-chip'}
                      >
                        {lvl.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 4. Filas editoriales separadas por líneas finas */}
              <div className="extra-sheet-rows">
                {/* Fecha */}
                <div className="extra-sheet-date-row">
                  <span className="extra-sheet-date-label">Fecha</span>
                  <input
                    type="date"
                    value={dateStr}
                    onChange={e => setDateStr(e.target.value)}
                    className="profile-edit-input extra-sheet-date-input"
                  />
                </div>

                {/* Calorías estimadas */}
                <div className="extra-sheet-calories-row">
                  <div className="extra-sheet-calories-main">
                    <div className="extra-sheet-calories-eyebrow">
                      {isManualCalories ? 'Calorías' : 'Calorías estimadas'}
                    </div>
                    {isManualCalories ? (
                      <div className="extra-sheet-calories-value-row">
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          value={manualCalories}
                          onChange={e => setManualCalories(e.target.value)}
                          className="extra-sheet-calories-input"
                        />
                        <span className="extra-sheet-calories-unit">kcal</span>
                      </div>
                    ) : (
                      <>
                        <div className="extra-sheet-calories-value-row">
                          <span className="extra-sheet-calories-num">~{calcResult.calories}</span>
                          <span className="extra-sheet-calories-unit">kcal</span>
                        </div>
                        <div className="extra-sheet-calories-meta">
                          {calcResult.weightUsed} kg · MET {calcResult.met}
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isManualCalories) {
                        setIsManualCalories(false)
                        setManualCalories('')
                      } else {
                        setIsManualCalories(true)
                        setManualCalories(String(calcResult.calories || 0))
                      }
                    }}
                    className={isManualCalories ? 'extra-sheet-manual-btn extra-sheet-manual-btn-active' : 'extra-sheet-manual-btn'}
                  >
                    {isManualCalories ? 'Auto' : 'Manual'}
                  </button>
                </div>

                {/* Acordeón limpio: Más detalles */}
                <div className="extra-sheet-accordion">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="extra-sheet-accordion-btn"
                    aria-expanded={showAdvanced}
                  >
                    <span className="extra-sheet-accordion-left">
                      <span>Más detalles</span>
                      {(videoUrl || notes || title) && (
                        <span className="extra-sheet-accordion-badge">Con datos</span>
                      )}
                    </span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.75}
                      className={showAdvanced ? 'extra-sheet-accordion-chevron extra-sheet-accordion-chevron-open' : 'extra-sheet-accordion-chevron'}
                    />
                  </button>

                  {showAdvanced && (
                    <div className="extra-sheet-accordion-panel">
                      {/* Título opcional */}
                      <div className="extra-sheet-field">
                        <label className="extra-sheet-field-label">
                          Título personalizado (opcional)
                        </label>
                        <input
                          type="text"
                          value={title}
                          onChange={e => setTitle(e.target.value)}
                          placeholder={`Por defecto: ${activityMeta.defaultTitle}`}
                          className="extra-sheet-input"
                        />
                      </div>

                      {/* Enlace de vídeo opcional */}
                      <div className="extra-sheet-field">
                        <label className="extra-sheet-field-label">
                          Enlace de vídeo (YouTube)
                        </label>
                        <input
                          type="url"
                          value={videoUrl}
                          onChange={e => setVideoUrl(e.target.value)}
                          placeholder="https://www.youtube.com/watch?v=..."
                          className="extra-sheet-input"
                        />
                        {ytThumb && (
                          <a
                            href={videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="extra-sheet-yt-preview"
                          >
                            <img
                              src={ytThumb}
                              alt="Miniatura de YouTube"
                              className="extra-sheet-yt-thumb"
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="extra-sheet-yt-title">Vídeo vinculado</div>
                              <div className="extra-sheet-yt-url">{videoUrl}</div>
                            </div>
                            <ExternalLink size={14} className="extra-sheet-accent-icon" style={{ flexShrink: 0 }} />
                          </a>
                        )}
                      </div>

                      {/* Notas opcionales */}
                      <div className="extra-sheet-field">
                        <label className="extra-sheet-field-label">
                          Notas (opcional)
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={e => setNotes(e.target.value)}
                          placeholder="Sensaciones, ruta, etc..."
                          className="extra-sheet-input extra-sheet-textarea"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Guardar como favorito: control limpio y directo, sin icono decorativo */}
                {!isEditing && (
                  <label className="extra-sheet-fav-toggle">
                    <span className="extra-sheet-fav-text">
                      Guardar en favoritos para repetir con 1 clic
                    </span>
                    <input
                      type="checkbox"
                      checked={saveAsFavorite}
                      onChange={e => setSaveAsFavorite(e.target.checked)}
                      className="extra-sheet-switch"
                    />
                  </label>
                )}
              </div>

              {error && (
                <div className="extra-sheet-error">
                  {error}
                </div>
              )}
            </form>
          </div>

          {/* Botones de acción: acabado sobrio y deportivo con margen inferior generoso */}
          <div className="extra-sheet-footer">
            <button
              type="button"
              onClick={onClose}
              className="extra-sheet-btn-cancel"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="extra-activity-form"
              disabled={saving}
              className="extra-sheet-btn-primary"
            >
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Registrar actividad'}
            </button>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
