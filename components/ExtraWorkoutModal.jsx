'use client'

import { useState, useEffect, useMemo } from 'react'
import { Drawer } from 'vaul'
import {
  X, Check, Star,
  ExternalLink,
  Footprints, Bike, PlayCircle, Zap, Waves, Trophy, Heart, Activity, Trash2,
  Dumbbell, ChevronDown, Loader2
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

  const parsedMins = parseInt(durationMinutes, 10)
  const canSubmit = !saving && Number.isFinite(parsedMins) && parsedMins > 0

  return (
    <Drawer.Root open={isOpen} onOpenChange={(next) => { if (!next) onClose?.() }} container={container}>
      <Drawer.Portal>
        <Drawer.Overlay className="extra-sheet-overlay" />
        <Drawer.Content className="extra-sheet-content" aria-describedby={undefined}>
          {/* iOS 26 Liquid Glass Navigation Bar: X (left) & ✓ (right) */}
          <div className="extra-sheet-topbar">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="extra-sheet-glass-btn"
            >
              <X size={20} strokeWidth={2} />
            </button>

            <button
              type="submit"
              form="extra-activity-form"
              disabled={saving}
              aria-label={isEditing ? 'Guardar cambios' : 'Registrar actividad'}
              className={
                canSubmit
                  ? 'extra-sheet-glass-btn extra-sheet-confirm-btn extra-sheet-confirm-ready'
                  : 'extra-sheet-glass-btn extra-sheet-confirm-btn'
              }
            >
              {saving ? (
                <Loader2 size={19} strokeWidth={2.2} className="extra-sheet-spin" />
              ) : (
                <Check size={20} strokeWidth={2.4} />
              )}
            </button>
          </div>

          {/* Large iOS 26 Title below the glass bar */}
          <div className="extra-sheet-header">
            <Drawer.Title className="extra-sheet-title">
              {isEditing ? 'Editar entreno' : 'Añadir entreno'}
            </Drawer.Title>
            <Drawer.Description className="sr-only">
              Registra una actividad extra para sumarla a tu día y a tus calorías quemadas
            </Drawer.Description>
          </div>

          <div className="extra-sheet-body">
            {/* Favoritos guardados */}
            {!isEditing && favorites.length > 0 && (
              <div className="extra-sheet-fav-section">
                <div className="extra-sheet-section-caption">
                  <Star size={11} className="extra-sheet-accent-icon" />
                  <span>Favoritos</span>
                </div>
                <div className="extra-sheet-chip-row">
                  {favorites.map(fav => (
                    <div
                      key={fav.id}
                      onClick={() => applyFavorite(fav)}
                      className="extra-sheet-fav-chip"
                    >
                      <span className="extra-sheet-accent-icon" style={{ display: 'flex' }}>
                        {getActivityIcon(fav.activity_type, 14)}
                      </span>
                      <span>{fav.title}</span>
                      <span className="extra-sheet-fav-dur">{fav.duration_minutes} min</span>
                      <button
                        type="button"
                        onClick={(e) => removeFavorite(fav.id, e)}
                        title="Quitar favorito"
                        className="extra-sheet-fav-remove"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form id="extra-activity-form" onSubmit={handleSubmit} noValidate className="extra-sheet-form">
              {/* Card 1: Entreno / Tipo de actividad (estilo iOS 26 Fitness) */}
              <div className="extra-sheet-card">
                <div className="extra-sheet-row extra-sheet-row-activity">
                  <div className="extra-sheet-row-leading">
                    <span className="extra-sheet-activity-badge-icon">
                      {getActivityIcon(activityType, 18)}
                    </span>
                    <span className="extra-sheet-row-label">Entreno</span>
                  </div>
                  <span className="extra-sheet-selected-pill">
                    {activityMeta.shortLabel}
                  </span>
                </div>

                <div className="extra-sheet-card-divider" />

                <div className="extra-sheet-activity-strip">
                  <div className="extra-sheet-chip-row">
                    {ACTIVITY_TYPES.map(act => {
                      const selected = activityType === act.id
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => setActivityType(act.id)}
                          className={
                            selected
                              ? 'extra-sheet-act-pill extra-sheet-act-pill-active'
                              : 'extra-sheet-act-pill'
                          }
                        >
                          <span className="extra-sheet-act-icon">{getActivityIcon(act.id, 14)}</span>
                          <span>{act.shortLabel}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Card 2: Duración, Distancia, Ritmo e Intensidad */}
              <div className="extra-sheet-card">
                {/* Duración */}
                <label className="extra-sheet-row extra-sheet-row-input">
                  <span className="extra-sheet-row-label">Duración</span>
                  <div className="extra-sheet-value-pill">
                    <input
                      type="number"
                      min="1"
                      max="600"
                      required
                      value={durationMinutes}
                      onChange={e => setDurationMinutes(e.target.value)}
                      placeholder="30"
                      className="extra-sheet-num-input"
                    />
                    <span className="extra-sheet-num-unit">min</span>
                  </div>
                </label>

                {/* Distancia (solo si aplica) */}
                {activityMeta.supportsDistance && (
                  <>
                    <div className="extra-sheet-card-divider" />
                    <label className="extra-sheet-row extra-sheet-row-input">
                      <span className="extra-sheet-row-label">Distancia</span>
                      <div className="extra-sheet-value-pill">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={distanceKm}
                          onChange={e => {
                            const val = e.target.value
                            if (/^[0-9]*[.,]?[0-9]*$/.test(val)) setDistanceKm(val)
                          }}
                          placeholder="0"
                          className="extra-sheet-num-input"
                        />
                        <span className="extra-sheet-num-unit">km</span>
                      </div>
                    </label>
                  </>
                )}

                {/* Ritmo / Velocidad calculada */}
                {paceColumn && (
                  <>
                    <div className="extra-sheet-card-divider" />
                    <div className="extra-sheet-row">
                      <span className="extra-sheet-row-label">
                        {activityType === 'cycling' ? 'Velocidad media' : 'Ritmo medio'}
                      </span>
                      <span className="extra-sheet-pace-value">
                        {paceColumn.value} <span className="extra-sheet-pace-unit">{paceColumn.label.toLowerCase()}</span>
                      </span>
                    </div>
                  </>
                )}

                <div className="extra-sheet-card-divider" />

                {/* Intensidad: Segmented Control nativo iOS */}
                <div className="extra-sheet-segmented-row">
                  <span className="extra-sheet-row-label">Intensidad</span>
                  <div className="extra-sheet-segmented" role="radiogroup" aria-label="Intensidad">
                    {INTENSITY_LEVELS.map(lvl => {
                      const active = intensity === lvl.id
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setIntensity(lvl.id)}
                          className={
                            active
                              ? 'extra-sheet-seg-btn extra-sheet-seg-btn-active'
                              : 'extra-sheet-seg-btn'
                          }
                        >
                          {lvl.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Card 3: Fecha y Calorías */}
              <div className="extra-sheet-card">
                {/* Fecha */}
                <div className="extra-sheet-row">
                  <span className="extra-sheet-row-label">Fecha</span>
                  <div className="extra-sheet-date-pill">
                    <input
                      type="date"
                      value={dateStr}
                      onChange={e => setDateStr(e.target.value)}
                      className="extra-sheet-date-input"
                    />
                  </div>
                </div>

                <div className="extra-sheet-card-divider" />

                {/* Calorías */}
                <div className="extra-sheet-row extra-sheet-row-calories">
                  <div className="extra-sheet-calories-main">
                    <span className="extra-sheet-row-label">Calorías</span>
                    {!isManualCalories && (
                      <span className="extra-sheet-row-sub">
                        {calcResult.weightUsed} kg · MET {calcResult.met}
                      </span>
                    )}
                  </div>

                  <div className="extra-sheet-calories-right">
                    {isManualCalories ? (
                      <div className="extra-sheet-value-pill extra-sheet-value-pill-sm">
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          value={manualCalories}
                          onChange={e => setManualCalories(e.target.value)}
                          className="extra-sheet-num-input extra-sheet-cal-input"
                        />
                        <span className="extra-sheet-num-unit">kcal</span>
                      </div>
                    ) : (
                      <div className="extra-sheet-calories-readout">
                        <span className="extra-sheet-calories-num">~{calcResult.calories}</span>
                        <span className="extra-sheet-calories-unit">kcal</span>
                      </div>
                    )}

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
                      className={
                        isManualCalories
                          ? 'extra-sheet-pill-action extra-sheet-pill-action-active'
                          : 'extra-sheet-pill-action'
                      }
                    >
                      {isManualCalories ? 'Auto' : 'Manual'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 4: Más detalles & Guardar en favoritos */}
              <div className="extra-sheet-card">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="extra-sheet-row extra-sheet-row-btn"
                  aria-expanded={showAdvanced}
                >
                  <span className="extra-sheet-accordion-left">
                    <span className="extra-sheet-row-label">Más detalles</span>
                    {(videoUrl || notes || title) && (
                      <span className="extra-sheet-dot-indicator" aria-label="Con datos" />
                    )}
                  </span>
                  <ChevronDown
                    size={17}
                    strokeWidth={2}
                    className={
                      showAdvanced
                        ? 'extra-sheet-accordion-chevron extra-sheet-accordion-chevron-open'
                        : 'extra-sheet-accordion-chevron'
                    }
                  />
                </button>

                {showAdvanced && (
                  <div className="extra-sheet-accordion-panel">
                    <div className="extra-sheet-card-divider" />
                    <div className="extra-sheet-field">
                      <label className="extra-sheet-field-label">Título</label>
                      <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder={activityMeta.defaultTitle}
                        className="extra-sheet-input"
                      />
                    </div>

                    <div className="extra-sheet-card-divider" />
                    <div className="extra-sheet-field">
                      <label className="extra-sheet-field-label">Vídeo (YouTube)</label>
                      <input
                        type="url"
                        value={videoUrl}
                        onChange={e => setVideoUrl(e.target.value)}
                        placeholder="https://youtube.com/watch?v=..."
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

                    <div className="extra-sheet-card-divider" />
                    <div className="extra-sheet-field">
                      <label className="extra-sheet-field-label">Notas</label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder="Sensaciones, ruta, etc."
                        className="extra-sheet-input extra-sheet-textarea"
                      />
                    </div>
                  </div>
                )}

                {!isEditing && (
                  <>
                    <div className="extra-sheet-card-divider" />
                    <label className="extra-sheet-row extra-sheet-fav-toggle">
                      <span className="extra-sheet-row-label">Guardar en favoritos</span>
                      <input
                        type="checkbox"
                        checked={saveAsFavorite}
                        onChange={e => setSaveAsFavorite(e.target.checked)}
                        className="extra-sheet-switch"
                      />
                    </label>
                  </>
                )}
              </div>

              {error && (
                <div className="extra-sheet-error">
                  {error}
                </div>
              )}
            </form>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
