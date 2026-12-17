'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { SPRING_LIQUID, SPRING_PRESS } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'
import { routineService, DAYS_OF_WEEK } from '@/services/routines'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import { workoutService } from '@/services/workouts'
import { Dumbbell, Plus, Edit2, Trash2, Calendar, X, ArrowLeft, Loader2, ChevronRight, ChevronDown, ChevronLeft, Download, CheckCircle2, User, Target, Dumbbell as DumbbellIcon, Clock, XCircle, Star, Sun, Moon, Globe, Lock, Copy, Users, Search, MoreHorizontal } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import BottomSheet from '@/components/BottomSheet'
import RoutineDetailSheet from '@/components/RoutineDetailSheet'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import { cacheSet, cacheGet } from '@/services/dataCache'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'
import { assignRoutineCovers, DEFAULT_COVER } from '@/utils/routineCovers'

const EMPTY_DAY_DESCRIPTIONS = { monday: '', tuesday: '', wednesday: '', thursday: '', friday: '', saturday: '', sunday: '' }
const EMPTY_ROUTINE_DATA = { name: '', description: '', is_public: false, day_descriptions: { ...EMPTY_DAY_DESCRIPTIONS }, schedule: { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] } }
const EMPTY_EXERCISE_ENTRY = { exercise_id: '', sets: 3, reps: 10, rest_seconds: 60, notes: '', duration_minutes: 30 }

const parseRoutineHelper = (r) => {
  try {
    const s = JSON.parse(r.description)
    if (s?.schedule) return { ...r, schedule: s.schedule, description: s.description || '', day_descriptions: s.day_descriptions || { ...EMPTY_DAY_DESCRIPTIONS } }
  } catch (e) {}
  return { ...r, schedule: EMPTY_ROUTINE_DATA.schedule, day_descriptions: { ...EMPTY_DAY_DESCRIPTIONS } }
}

// Pista horizontal estilo Nike Run Club / Apple Fitness+: la tarjeta centrada
// queda a escala 1 y las vecinas se achican/atenúan según su distancia al
// centro del contenedor visible. Se recalcula en cada scroll (rAF) y resize.
function useCarouselScale(count) {
  // containerEl is state (not a plain ref) so that remounting the carousel
  // div — e.g. after leaving to edit a routine and coming back — triggers
  // the effect below again and re-measures; a plain ref wouldn't change
  // identity on remount, so metrics would stay stale from the old mount.
  const [containerEl, setContainerEl] = useState(null)
  const itemRefs = useRef([])
  const [metrics, setMetrics] = useState([])

  const measure = useCallback(() => {
    const container = containerEl
    if (!container) return
    const containerRect = container.getBoundingClientRect()
    const centerX = containerRect.left + containerRect.width / 2
    const next = itemRefs.current.map((el) => {
      if (!el) return { scale: 1, opacity: 1 }
      const rect = el.getBoundingClientRect()
      const cardCenter = rect.left + rect.width / 2
      const dist = Math.abs(cardCenter - centerX)
      const ratio = Math.min(dist / (rect.width || 1), 1)
      return { scale: 1 - ratio * 0.06, opacity: 1 - ratio * 0.35 }
    })
    setMetrics(next)
  }, [containerEl])

  useEffect(() => {
    if (!containerEl) return
    const t = setTimeout(measure, 50)
    let raf = null
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => { measure(); raf = null })
    }
    containerEl.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      clearTimeout(t)
      containerEl.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [measure, count, containerEl])

  const setItemRef = (index) => (el) => { itemRefs.current[index] = el }

  return { containerRef: setContainerEl, setItemRef, metrics }
}

export default function Routines({ navigateTo, onFormViewChange }) {
  const { user, updateUser } = useAuth()
  const [routines, setRoutines] = useState(() => {
    const cr = cacheGet('routines_raw')
    return cr ? cr.map(parseRoutineHelper) : []
  })
  const [publicRoutines, setPublicRoutines] = useState([])
  const [exercises, setExercises] = useState(() => cacheGet('exercises') || [])
  const [loading, setLoading] = useState(() => !cacheGet('routines_raw'))
  const [error, setError] = useState('')
  const [view, setView] = useState('list')
  const [listTab, setListTab] = useState('mine')
  const [sheetRoutine, setSheetRoutine] = useState(null) // { id, isCommunity } | null
  // Portal target for the vaul sheet: mounting it inside this node (instead of
  // document.body, vaul's default) keeps it a descendant of .nrc-mono so it
  // inherits that scope's opaque CSS-variable overrides instead of :root's
  // translucent ones.
  const [monoRoot, setMonoRoot] = useState(null)
  const [detailExercise, setDetailExercise] = useState(null)
  const [formData, setFormData] = useState(EMPTY_ROUTINE_DATA)
  const [currentDay, setCurrentDay] = useState('monday')
  const [saving, setSaving] = useState(false)
  const [copying, setCopying] = useState(null)
  const [exerciseSearchState, setExerciseSearchState] = useState({})
  const [exerciseSearchOpen, setExerciseSearchOpen] = useState(null)
  const [exerciseCategoryFilter, setExerciseCategoryFilter] = useState({})
  const [replicateDayModal, setReplicateDayModal] = useState(false)
  const [showQuickCreate, setShowQuickCreate] = useState(null) // key `${day}-${index}` del campo que lo abrió
  const [quickForm, setQuickForm] = useState({ name: '', muscle_group: MUSCLE_GROUPS[0], description: '' })
  const [quickSaving, setQuickSaving] = useState(false)
  const [quickError, setQuickError] = useState('')
  const [activeRoutineId, setActiveRoutineId] = useState(() => { const stored = localStorage.getItem('activeRoutineId'); return stored ? parseInt(stored) : null })
  const [cardMenuRoutine, setCardMenuRoutine] = useState(null)
  const [pendingRoutineSwitch, setPendingRoutineSwitch] = useState(null)
  const { theme, toggleTheme } = useTheme()

  const myCovers = useMemo(() => assignRoutineCovers(routines, exercises), [routines, exercises])
  const communityCovers = useMemo(() => assignRoutineCovers(publicRoutines, exercises), [publicRoutines, exercises])
  const mineCarousel = useCarouselScale(routines.length)
  const communityCarousel = useCarouselScale(publicRoutines.length)

  const openSheet = (routine, isCommunity = false) => { setError(''); setSheetRoutine({ id: routine.id, isCommunity }) }
  const closeSheet = () => setSheetRoutine(null)
  const sheetRoutineObj = sheetRoutine
    ? (sheetRoutine.isCommunity ? publicRoutines : routines).find(r => r.id === sheetRoutine.id) || null
    : null

  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  useEffect(() => {
    if (typeof onFormViewChange === 'function') {
      onFormViewChange(view === 'create')
    }
    return () => {
      if (typeof onFormViewChange === 'function') {
        onFormViewChange(false)
      }
    }
  }, [view, onFormViewChange])

  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || view !== 'list') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [view])

  useEffect(() => { loadData() }, [])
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
  }, [view])
  useEffect(() => { if (listTab === 'community') { loadPublicRoutines(); loadData() } }, [listTab])
  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
      if (user.active_routine_id) localStorage.setItem('activeRoutineId', user.active_routine_id)
      else localStorage.removeItem('activeRoutineId')
    }
  }, [user?.active_routine_id])
  useEffect(() => { if (activeRoutineId) localStorage.setItem('activeRoutineId', activeRoutineId); else localStorage.removeItem('activeRoutineId') }, [activeRoutineId])

  const persistActiveRoutine = async (routineId) => {
    setActiveRoutineId(routineId)
    try { await updateUser({ active_routine_id: routineId }) } catch {}
  }

  const toggleActiveRoutine = async (routineId) => {
    if (activeRoutineId === routineId) {
      await persistActiveRoutine(null)
      return
    }
    if (!activeRoutineId) {
      await persistActiveRoutine(routineId)
      return
    }
    // Switching between two different routines — check saved + in-progress workouts
    try {
      const inProgress = !!localStorage.getItem('workoutInProgress')
      const t = new Date()
      const start = new Date(t.getFullYear(), t.getMonth(), t.getDate()).toISOString()
      const end = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59, 59).toISOString()
      const todayWorkouts = await workoutService.getByDateRange(start, end)
      if (inProgress || todayWorkouts.length > 0) {
        setPendingRoutineSwitch(routineId)
      } else {
        await persistActiveRoutine(routineId)
      }
    } catch {
      await persistActiveRoutine(routineId)
    }
  }

  const confirmRoutineSwitch = async () => {
    await persistActiveRoutine(pendingRoutineSwitch)
    setPendingRoutineSwitch(null)
  }

  const parseRoutine = parseRoutineHelper

  const loadData = async (forceSpinner = false) => {
    const cr = cacheGet('routines_raw')
    const ce = cacheGet('exercises')
    if (cr) setRoutines(cr.map(parseRoutine))
    if (ce) setExercises(ce)

    if (forceSpinner || !cr) {
      setLoading(true)
    }

    try {
      const fetchExPromise = (ce && ce.length > 0 && !forceSpinner)
        ? Promise.resolve(ce)
        : exerciseService.getAll().catch(() => ce || [])

      const [routinesData, exercisesData] = await Promise.all([
        routineService.getAll(),
        fetchExPromise
      ])
      setRoutines(routinesData.map(parseRoutine))
      setExercises(exercisesData)
      cacheSet('routines_raw', routinesData)
      if (exercisesData && exercisesData.length > 0) cacheSet('exercises', exercisesData)
    } catch (err) {
      if (cr) setRoutines(cr.map(parseRoutine))
      if (ce) setExercises(ce)
      if (!cr) setError('Error al cargar datos')
    } finally { setLoading(false) }
  }

  const loadPublicRoutines = async () => {
    try {
      const data = await routineService.getPublic()
      setPublicRoutines(Array.isArray(data) ? data.map(parseRoutine) : [])
    } catch (err) {
      if (listTab === 'community') setError('Error al cargar rutinas públicas')
    }
  }

  // Map: source_routine_id -> { copy, hasUpdate }
  const savedCopiesMap = Object.fromEntries(
    routines
      .filter(r => r.source_routine_id)
      .map(r => [r.source_routine_id, r])
  )

  const hasUpdate = (communityRoutine) => {
    const copy = savedCopiesMap[communityRoutine.id]
    if (!copy) return false
    if (!communityRoutine.updated_at || !copy.source_synced_at) return false
    return new Date(communityRoutine.updated_at) > new Date(copy.source_synced_at)
  }

  const handleSaveFromCommunity = async (routine) => {
    setCopying(routine.id)
    try {
      await routineService.save(routine.id)
      await loadData()
      closeSheet()
      if (!savedCopiesMap[routine.id]) setListTab('mine')
    } catch (err) {
      const msg = err.response?.data?.detail || 'Error al guardar rutina'
      setError(msg)
    } finally { setCopying(null) }
  }

  const getDayLabel = (dayValue) => DAYS_OF_WEEK.find(d => d.value === dayValue)?.label || dayValue
  const getExercise = (exerciseId) => exercises.find(e => e.id === parseInt(exerciseId)) || null
  const getExerciseName = (exerciseId) => exercises.find(e => e.id === parseInt(exerciseId))?.name || 'Ejercicio desconocido'
  const getExerciseMuscleGroup = (exerciseId) => exercises.find(e => e.id === parseInt(exerciseId))?.muscle_group || ''
  const getExerciseDisplayMode = (ex) => {
    if (ex?.execution_mode === 'distance_time') return 'cardio'
    if (ex?.execution_mode === 'time') return 'time'
    if (ex?.execution_mode === 'sets_reps') return 'sets_reps'
    return getExerciseMuscleGroup(ex?.exercise_id) === 'Cardio' ? 'cardio' : 'sets_reps'
  }
  const getTotalExercises = (schedule) => Object.values(schedule).reduce((total, dayExercises) => total + dayExercises.length, 0)
  const goToList = () => { setError(''); setView('list'); setFormData(EMPTY_ROUTINE_DATA) }
  const goToCreate = () => { setError(''); setFormData(EMPTY_ROUTINE_DATA); setCurrentDay('monday'); setView('create') }
  const goToEdit = (routine) => { setError(''); setFormData({ id: routine.id, name: routine.name, description: routine.description || '', is_public: routine.is_public || false, day_descriptions: routine.day_descriptions || { ...EMPTY_DAY_DESCRIPTIONS }, schedule: routine.schedule || EMPTY_ROUTINE_DATA.schedule }); setCurrentDay('monday'); setView('create') }
  const updateDayDescription = (day, value) => { setFormData(prev => ({ ...prev, day_descriptions: { ...prev.day_descriptions, [day]: value } })) }
  const saveQuickExercise = async (targetKey) => {
    if (!quickForm.name.trim()) { setQuickError('El nombre es requerido'); return }
    setQuickSaving(true); setQuickError('')
    try {
      const created = await exerciseService.create({ name: quickForm.name.trim(), muscle_group: quickForm.muscle_group, description: quickForm.description.trim(), youtube_video_id: '' })
      setExercises(prev => [...prev, created])
      const [day, idx] = targetKey.split('-')
      updateExerciseInDay(day, parseInt(idx), 'exercise_id', created.id)
      setShowQuickCreate(null)
      setQuickForm({ name: '', muscle_group: MUSCLE_GROUPS[0], description: '' })
      setExerciseSearchOpen(null)
    } catch { setQuickError('Error al crear el ejercicio') }
    finally { setQuickSaving(false) }
  }

  const addExerciseToDay = () => { setFormData(prev => ({ ...prev, schedule: { ...prev.schedule, [currentDay]: [...prev.schedule[currentDay], { ...EMPTY_EXERCISE_ENTRY }] } })) }
  const removeExerciseFromDay = (day, index) => { setFormData(prev => ({ ...prev, schedule: { ...prev.schedule, [day]: prev.schedule[day].filter((_, i) => i !== index) } })) }
  const updateExerciseInDay = (day, index, field, value) => { setFormData(prev => ({ ...prev, schedule: { ...prev.schedule, [day]: prev.schedule[day].map((ex, i) => i === index ? { ...ex, [field]: value } : ex) } })) }
  const replicateDayTo = (targetDay) => {
    const sourceExercises = formData.schedule[currentDay].map(ex => ({ ...ex }))
    setFormData(prev => ({ ...prev, schedule: { ...prev.schedule, [targetDay]: sourceExercises } }))
    setReplicateDayModal(false)
  }

  const handleSave = async () => {
    if (!formData.name.trim()) { setError('El nombre de la rutina es obligatorio'); return }
    setSaving(true)
    try {
      const dataToSave = { name: formData.name, description: JSON.stringify({ description: formData.description, schedule: formData.schedule, day_descriptions: formData.day_descriptions }), day_of_week: 'monday', exercise_ids: [], is_public: formData.is_public }
      if (formData.id) await routineService.update(formData.id, dataToSave); else await routineService.create(dataToSave)
      await loadData(); goToList()
    } catch (err) {
      if (err.queued) { goToList() }
      else { setError(err.response?.data?.detail || 'Error al guardar rutina') }
    } finally { setSaving(false) }
  }

  const handleDelete = async (id, onSuccess) => { if (!confirm('Estas seguro de eliminar esta rutina?')) return; if (!navigator.onLine) { setError('Sin conexión — no se puede eliminar ahora'); return } try { await routineService.delete(id); await loadData(); onSuccess?.() } catch (err) { setError('Error al eliminar rutina') } }

  const DAY_ABBR = { monday:'L', tuesday:'M', wednesday:'X', thursday:'J', friday:'V', saturday:'S', sunday:'D' }
  const getActiveDays  = (schedule) => DAYS_OF_WEEK.filter(d => (schedule?.[d.value]||[]).length > 0).length
  const renderCoverCard = (routine, isCommunity, covers, carousel, index) => {
    const isActive = activeRoutineId === routine.id
    const activeDays = getActiveDays(routine.schedule)
    const totalEx = getTotalExercises(routine.schedule)
    const isOwnPublicRoutine = isCommunity && routine.user_id === user?.id
    const needsUpdate = isCommunity && !isOwnPublicRoutine && hasUpdate(routine)
    const alreadySavedFlag = isCommunity && !isOwnPublicRoutine && !needsUpdate && !!savedCopiesMap[routine.id]
    const metric = carousel.metrics[index]
    const coverUrl = covers[routine.id] || DEFAULT_COVER

    return (
      <motion.div
        key={routine.id}
        ref={carousel.setItemRef(index)}
        className={`nrc-carousel-card${isActive ? ' is-active' : ''}`}
        style={{ scale: metric?.scale ?? (index === 0 ? 1 : 0.94), opacity: metric?.opacity ?? (index === 0 ? 1 : 0.65) }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_PRESS}
        onClick={() => openSheet(routine, isCommunity)}
      >
        <div className="nrc-carousel-card-bg" style={{ backgroundImage: `url(${coverUrl})` }} />
        <div className="nrc-carousel-card-gradient" />

        <div className="nrc-carousel-card-top">
          <span className={`nrc-carousel-badge${isActive ? ' is-active' : ''}`}>
            {isActive ? `ACTIVA · ${activeDays} DÍAS/SEM` : isCommunity ? `@${routine.creator_username || '?'}` : `${activeDays} DÍAS/SEM`}
          </span>
          {!isCommunity && (
            <button
              type="button"
              className="nrc-carousel-more-btn"
              onClick={e => { e.stopPropagation(); setCardMenuRoutine(routine) }}
              title="Más opciones"
            >
              <MoreHorizontal size={18} />
            </button>
          )}
        </div>

        <div className="nrc-carousel-card-bottom">
          <span className="nrc-carousel-title">{routine.name}</span>
          <div className="nrc-carousel-day-dots">
            {DAYS_OF_WEEK.map(d => {
              const hasEx = (routine.schedule?.[d.value]||[]).length > 0
              return (
                <div key={d.value} title={d.label} className={`nrc-carousel-day-dot${hasEx ? ' active' : ''}`}>
                  {DAY_ABBR[d.value]}
                </div>
              )
            })}
          </div>
          <p className="nrc-carousel-summary">{totalEx} ejercicios · {activeDays} días/sem</p>

          {isCommunity ? (
            isOwnPublicRoutine ? (
              <div className="nrc-carousel-static-label"><Globe size={14} />Tu rutina pública</div>
            ) : needsUpdate ? (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleSaveFromCommunity(routine) }}
                disabled={copying === routine.id}
                className="nrc-carousel-cta"
              >
                {copying === routine.id ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                {copying === routine.id ? 'Actualizando...' : 'Actualización disponible'}
              </button>
            ) : alreadySavedFlag ? (
              <div className="nrc-carousel-static-label"><CheckCircle2 size={14} />Ya guardada</div>
            ) : (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleSaveFromCommunity(routine) }}
                disabled={copying === routine.id}
                className="nrc-carousel-cta"
              >
                {copying === routine.id ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {copying === routine.id ? 'Guardando...' : 'Guardar rutina'}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); toggleActiveRoutine(routine.id) }}
              className={`nrc-carousel-cta${isActive ? ' is-active' : ''}`}
            >
              {isActive ? <CheckCircle2 size={16} /> : <Star size={16} fill="currentColor" />}
              {isActive ? 'Rutina activa ✓' : 'Activar rutina'}
            </button>
          )}

          <button type="button" className="nrc-carousel-link" onClick={(e) => { e.stopPropagation(); openSheet(routine, isCommunity) }}>
            Ver días y ejercicios <ChevronDown size={14} />
          </button>
        </div>
      </motion.div>
    )
  }

  const renderCarousel = (list, isCommunity, covers, carousel) => (
    <div className="nrc-carousel-wrap">
      <div className="nrc-carousel" ref={carousel.containerRef}>
        {list.map((routine, i) => renderCoverCard(routine, isCommunity, covers, carousel, i))}
      </div>
    </div>
  )

  const renderListView = () => (
    <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
      {/* Tabs (Pill Segmented Control with Liquid Glass sliding pill) */}
      <div className="pill-segmented" style={{ marginBottom: '4px' }}>
        <button
          type="button"
          onClick={() => setListTab('mine')}
          className={`pill-segmented-btn has-liquid-pill ${listTab === 'mine' ? 'active' : ''}`}
        >
          {listTab === 'mine' && (
            <motion.span
              layoutId="routines-list-tab-pill"
              className="liquid-active-pill-accent"
              transition={SPRING_LIQUID}
              aria-hidden="true"
            />
          )}
          <User size={15} style={{ flexShrink: 0 }} />
          <span>Mis rutinas</span>
          {routines.length > 0 && (
            <span className="pill-segmented-count">{routines.length}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setListTab('community')}
          className={`pill-segmented-btn has-liquid-pill ${listTab === 'community' ? 'active' : ''}`}
        >
          {listTab === 'community' && (
            <motion.span
              layoutId="routines-list-tab-pill"
              className="liquid-active-pill-accent"
              transition={SPRING_LIQUID}
              aria-hidden="true"
            />
          )}
          <Users size={15} style={{ flexShrink: 0 }} />
          <span>Comunidad</span>
          {publicRoutines.length > 0 && (
            <span className="pill-segmented-count">{publicRoutines.length}</span>
          )}
        </button>
      </div>

      {listTab === 'mine' && (
        <>
          {routines.length === 0 ? (
            <div className="empty">
              <Target className="w-16 h-16 empty-icon" />
              <p className="empty-text">No tienes rutinas creadas</p>
              <button onClick={goToCreate} className="nrc-pill-btn"><Plus size={18} />Crear tu primera rutina</button>
            </div>
          ) : (
            <>
              {!activeRoutineId && (
                <div className="nrc-session-card">
                  <div className="nrc-session-icon secondary static">
                    <Target size={19} />
                  </div>
                  <div className="nrc-session-body">
                    <div className="nrc-session-name">Ninguna rutina activa</div>
                    <div className="nrc-session-meta">Pulsa "•••" en la rutina que quieras activar esta semana</div>
                  </div>
                </div>
              )}
              {renderCarousel(routines, false, myCovers, mineCarousel)}
            </>
          )}
        </>
      )}

      {listTab === 'community' && (
        <>
          <div className="nrc-session-card">
            <div className="nrc-session-icon secondary static">
              <Globe size={19} />
            </div>
            <div className="nrc-session-body">
              <div className="nrc-session-name">Rutinas de la comunidad</div>
              <div className="nrc-session-meta">Copia cualquier rutina pública a tu biblioteca para empezar a entrenarla</div>
            </div>
          </div>
          {publicRoutines.length === 0 ? (
            <div className="empty">
              <Users className="w-16 h-16 empty-icon" />
              <p className="empty-text">Aún no hay rutinas públicas de otros usuarios</p>
              <p style={{fontSize:'13px',color:'var(--gray-500)',textAlign:'center'}}>Comparte la tuya marcándola como pública al crearla</p>
            </div>
          ) : renderCarousel(publicRoutines, true, communityCovers, communityCarousel)}
        </>
      )}
    </div>
  )

  const renderCreateView = () => (
    <div>
      {error && <div className="error" style={{marginBottom:'12px'}}><span>{error}</span><button onClick={() => setError('')} className="error-close"><X className="w-4 h-4" /></button></div>}

      {/* Información básica */}
      <div style={{marginBottom:'24px'}}>
        <div className="card-title" style={{marginBottom:'12px'}}>Información básica</div>
        <div className="grid-1 grid-md-2" style={{gap:'12px'}}>
          <div>
            <label className="label">Nombre de la rutina *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              className="input"
              placeholder="Ej: Full Body Strength"
            />
          </div>
          <div>
            <label className="label">Descripción</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              className="input"
              placeholder="Ej: Rutina de fuerza 4 días"
            />
          </div>
        </div>
        {/* Toggle comunidad */}
        <div style={{marginTop:'12px',paddingTop:'12px',borderTop:'1px solid var(--gray-800)'}}>
          <button
            type="button"
            onClick={() => setFormData({...formData, is_public: !formData.is_public})}
            style={{
              width:'100%',
              minHeight:'44px',
              padding:'10px 12px',
              borderRadius:'var(--radius-sm)',
              border:'1px solid',
              cursor:'pointer',
              display:'flex',
              alignItems:'center',
              gap:'10px',
              fontSize:'14px',
              fontWeight:500,
              textAlign:'left',
              background: formData.is_public ? 'color-mix(in srgb, var(--green) 10%, transparent)' : 'var(--gray-900)',
              borderColor: formData.is_public ? 'color-mix(in srgb, var(--green) 40%, transparent)' : 'var(--gray-700)',
              color: formData.is_public ? 'var(--green)' : 'var(--gray-400)',
            }}
          >
            <Users className="w-4 h-4" style={{flexShrink:0}} />
            <div style={{flex:1}}>
              <div>Comunidad</div>
              <div style={{fontSize:'12px',fontWeight:400,marginTop:'1px',color: formData.is_public ? 'color-mix(in srgb, var(--green) 80%, var(--gray-500))' : 'var(--gray-500)'}}>
                {formData.is_public ? 'Visible para todos los usuarios' : 'Solo visible para ti'}
              </div>
            </div>
            <div style={{width:'18px',height:'18px',borderRadius:'50%',border:`2px solid ${formData.is_public ? 'var(--green)' : 'var(--gray-600)'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              {formData.is_public && <div style={{width:'8px',height:'8px',borderRadius:'50%',background:'var(--green)'}} />}
            </div>
          </button>
        </div>
      </div>

      {/* Ejercicios por día */}
      <div style={{paddingTop:'24px',borderTop:'1px solid var(--card-border)'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'12px'}}>
          <div className="card-title" style={{marginBottom:0}}>Ejercicios por día</div>
          <span style={{fontSize:'13px',color:'var(--gray-500)',fontWeight:400}}>Total: {getTotalExercises(formData.schedule)}</span>
        </div>

        {/* Tabs días con scroll horizontal suave en pantallas chicas */}
        <div style={{display:'flex',gap:'6px',overflowX:'auto',paddingBottom:'6px',marginBottom:'12px',scrollbarWidth:'none',WebkitOverflowScrolling:'touch'}}>
          {DAYS_OF_WEEK.map((day) => {
            const count = formData.schedule[day.value].length
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => setCurrentDay(day.value)}
                className={`tab ${currentDay === day.value ? 'active' : ''}`}
                style={{padding:'6px 12px',fontSize:'12px',borderRadius:'999px',whiteSpace:'nowrap',flexShrink:0}}
              >
                <span className="tab-day-full">{day.label}</span>
                <span className="tab-day-short">{day.label.substring(0,3)}</span>
                {count > 0 && <span className="tab-count" style={{marginLeft:'5px'}}>{count}</span>}
              </button>
            )
          })}
        </div>

        {/* Día activo */}
        <div>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'8px',marginBottom:'10px',flexWrap:'wrap'}}>
            <span style={{fontSize:'13px',fontWeight:600,color:'var(--gray-200)',display:'flex',alignItems:'center',gap:'6px'}}>
              {getDayLabel(currentDay)}
              <span style={{fontSize:'11px',color:'var(--gray-500)',fontWeight:400}}>
                ({formData.schedule[currentDay].length}/20)
              </span>
            </span>
            <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
              {formData.schedule[currentDay].length > 0 && (
                <button
                  type="button"
                  onClick={() => setReplicateDayModal(true)}
                  className="btn btn-secondary btn-sm"
                  style={{padding:'5px 10px',fontSize:'12px',borderRadius:'6px'}}
                  title="Copiar este día a otro día"
                >
                  <Copy className="w-3.5 h-3.5" />Replicar
                </button>
              )}
              {formData.schedule[currentDay].length >= 20 ? (
                <span style={{fontSize:'11px',color:'var(--gray-500)'}}>Límite alcanzado</span>
              ) : (
                <button
                  type="button"
                  onClick={addExerciseToDay}
                  className="btn btn-secondary btn-sm"
                  style={{padding:'5px 10px',fontSize:'12px',borderRadius:'6px'}}
                  disabled={
                    formData.schedule[currentDay].length > 0 &&
                    !formData.schedule[currentDay][formData.schedule[currentDay].length - 1]?.exercise_id
                  }
                  title={
                    formData.schedule[currentDay].length > 0 &&
                    !formData.schedule[currentDay][formData.schedule[currentDay].length - 1]?.exercise_id
                      ? 'Selecciona el ejercicio anterior primero'
                      : ''
                  }
                >
                  <Plus className="w-3.5 h-3.5" />Agregar
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={formData.day_descriptions[currentDay] || ''}
            onChange={(e) => updateDayDescription(currentDay, e.target.value)}
            className="input"
            placeholder={`Nota del día (opcional)`}
            style={{height:'34px',padding:'6px 12px',fontSize:'12.5px',marginBottom:'12px'}}
          />

          {formData.schedule[currentDay].length === 0 ? (
            <div style={{textAlign:'center',padding:'24px 16px',background:'var(--gray-800)',borderRadius:'var(--radius-sm)',border:'1px dashed var(--gray-700)'}}>
              <DumbbellIcon className="w-7 h-7" style={{color:'var(--gray-600)',margin:'0 auto 6px'}} />
              <p style={{fontSize:'13px',color:'var(--gray-400)',margin:0}}>Sin ejercicios para este día</p>
              <p style={{fontSize:'11.5px',color:'var(--gray-500)',marginTop:'4px',marginBottom:0}}>Pulsa "Agregar" para empezar</p>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:'8px'}}>
              {formData.schedule[currentDay].map((ex, index) => (
                <div
                  key={index}
                  style={{
                    background:'var(--surface-subtle)',
                    borderRadius:'16px',
                    padding:'16px',
                    display:'flex',
                    flexDirection:'column',
                    gap:'10px'
                  }}
                >
                  {/* Fila 1: número + selector + delete */}
                  <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
                    <span style={{
                      fontSize:'11px',
                      fontWeight:700,
                      color:'var(--gold)',
                      background:'rgba(var(--gold-rgb), 0.12)',
                      borderRadius:'4px',
                      padding:'3px 6px',
                      flexShrink:0
                    }}>
                      #{index + 1}
                    </span>
                    <div style={{flex:1,minWidth:0,position:'relative'}}>
                      <Search style={{position:'absolute',left:'9px',top:'50%',transform:'translateY(-50%)',color:'var(--gray-500)',width:'13px',height:'13px',pointerEvents:'none'}} />
                      <input
                        type="text"
                        value={
                          exerciseSearchOpen === `${currentDay}-${index}`
                            ? (exerciseSearchState[`${currentDay}-${index}`] ?? '')
                            : (ex.exercise_id ? getExerciseName(ex.exercise_id) : '')
                        }
                        onChange={(e) => {
                          setExerciseSearchState(prev => ({...prev, [`${currentDay}-${index}`]: e.target.value}))
                          setExerciseSearchOpen(`${currentDay}-${index}`)
                        }}
                        onFocus={() => {
                          setExerciseSearchState(prev => ({...prev, [`${currentDay}-${index}`]: ''}))
                          setExerciseSearchOpen(`${currentDay}-${index}`)
                        }}
                        onBlur={() => setTimeout(() => setExerciseSearchOpen(null), 150)}
                        className="input"
                        style={{
                          height:'38px',
                          paddingLeft:'28px',
                          paddingRight: ex.exercise_id ? '28px' : '10px',
                          paddingTop:'6px',
                          paddingBottom:'6px',
                          fontSize:'13px',
                          background:'var(--card-bg)',
                          border:'1px solid var(--card-border)'
                        }}
                        placeholder="Buscar ejercicio..."
                      />
                      {ex.exercise_id && exerciseSearchOpen !== `${currentDay}-${index}` && (
                        <button
                          type="button"
                          onMouseDown={(e) => { e.preventDefault(); updateExerciseInDay(currentDay, index, 'exercise_id', '') }}
                          style={{position:'absolute',right:'8px',top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'var(--gray-500)',padding:'2px',display:'flex'}}
                          title="Limpiar ejercicio"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {exerciseSearchOpen === `${currentDay}-${index}` && (() => {
                        const key = `${currentDay}-${index}`
                        const term = exerciseSearchState[key] || ''
                        const catFilter = exerciseCategoryFilter[key] || ''
                        const filtered = exercises.filter(e =>
                          (!term || e.name.toLowerCase().includes(term.toLowerCase())) &&
                          (!catFilter || e.muscle_group === catFilter)
                        )
                        return (
                          <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:50,background:'var(--card-bg)',border:'1px solid var(--card-border)',borderRadius:'var(--radius-sm)',marginTop:'2px',boxShadow:'0 8px 24px rgba(0,0,0,0.12)'}}>
                            {/* Filtro por categoría */}
                            <div style={{display:'flex',gap:'4px',padding:'6px 8px',borderBottom:'1px solid var(--gray-700)',overflowX:'auto'}}>
                              {['', ...MUSCLE_GROUPS].map(cat => (
                                <button
                                  key={cat || 'all'}
                                  type="button"
                                  onMouseDown={(e) => { e.preventDefault(); setExerciseCategoryFilter(prev => ({ ...prev, [key]: cat })) }}
                                  style={{
                                    padding:'2px 8px',borderRadius:'999px',border:'1px solid',
                                    fontSize:'11px',fontWeight:600,whiteSpace:'nowrap',cursor:'pointer',flexShrink:0,
                                    background: catFilter === cat ? 'var(--gold)' : 'transparent',
                                    borderColor: catFilter === cat ? 'var(--gold)' : 'var(--gray-600)',
                                    color: catFilter === cat ? 'var(--btn-text)' : 'var(--gray-400)',
                                  }}
                                >
                                  {cat || 'Todos'}
                                </button>
                              ))}
                            </div>
                            {/* Resultados */}
                            <div style={{maxHeight:'180px',overflowY:'auto'}}>
                              {filtered.length === 0 ? (
                                <div style={{padding:'10px 14px',display:'flex',flexDirection:'column',alignItems:'center',gap:8}}>
                                  <span style={{fontSize:'13px',color:'var(--gray-500)'}}>Sin resultados</span>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => { e.preventDefault(); setShowQuickCreate(key); setQuickError(''); setQuickForm({ name: term, muscle_group: catFilter || MUSCLE_GROUPS[0], description: '' }); setExerciseSearchOpen(null) }}
                                    style={{fontSize:'12px',fontWeight:600,color:'var(--gold)',background:'transparent',border:'1px solid var(--gold)',borderRadius:'var(--radius-sm)',padding:'4px 12px',cursor:'pointer',display:'flex',alignItems:'center',gap:4}}
                                  >
                                    <Plus size={12} /> Crear "{term || 'ejercicio'}"
                                  </button>
                                </div>
                              ) : filtered.map(exercise => (
                                <div
                                  key={exercise.id}
                                  onMouseDown={() => {
                                    updateExerciseInDay(currentDay, index, 'exercise_id', exercise.id)
                                    setExerciseSearchOpen(null)
                                  }}
                                  style={{
                                    padding:'8px 12px',cursor:'pointer',fontSize:'13px',
                                    display:'flex',alignItems:'center',justifyContent:'space-between',
                                    background: String(ex.exercise_id) === String(exercise.id) ? 'rgba(251,191,36,0.1)' : 'transparent',
                                    color: String(ex.exercise_id) === String(exercise.id) ? 'var(--gold)' : 'var(--gray-200)',
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'var(--gray-700)'}
                                  onMouseLeave={e => e.currentTarget.style.background = String(ex.exercise_id) === String(exercise.id) ? 'rgba(251,191,36,0.1)' : 'transparent'}
                                >
                                  <span>{exercise.name}</span>
                                  <span style={{fontSize:'11px',color:'var(--gray-500)',marginLeft:'8px',flexShrink:0}}>{exercise.muscle_group}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExerciseFromDay(currentDay, index)}
                      className="action-icon delete"
                      style={{width:'32px',height:'32px',flexShrink:0}}
                      title="Eliminar ejercicio"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Fila 2: series/reps, tiempo o duración según tipo */}
                  {getExerciseDisplayMode(ex) === 'cardio' ? (
                    <div>
                      <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Duración objetivo (min)</label>
                      <input
                        type="number"
                        min="1"
                        value={ex.duration_minutes ?? 30}
                        onChange={(e) => updateExerciseInDay(currentDay, index, 'duration_minutes', parseInt(e.target.value) || 1)}
                        className="input"
                        style={{height:'38px',padding:'6px 10px',fontSize:'14px',background:'var(--card-bg)',border:'1px solid var(--card-border)'}}
                      />
                    </div>
                  ) : (
                    <div style={{display:'grid',gridTemplateColumns:'repeat(3, 1fr)',gap:'6px'}}>
                      <div>
                        <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Series</label>
                        <div className="ios-stepper" style={{height:'38px'}}>
                          <button type="button" className="ios-stepper-btn" onClick={() => updateExerciseInDay(currentDay, index, 'sets', Math.max(1, ex.sets - 1))}>−</button>
                          <input type="number" inputMode="numeric" min="1" className="ios-stepper-input" style={{fontSize:'15px'}} value={ex.sets} onChange={(e) => updateExerciseInDay(currentDay, index, 'sets', parseInt(e.target.value) || 1)} />
                          <button type="button" className="ios-stepper-btn plus" onClick={() => updateExerciseInDay(currentDay, index, 'sets', ex.sets + 1)}>+</button>
                        </div>
                      </div>
                      {getExerciseDisplayMode(ex) === 'time' ? (
                        <div>
                          <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Trabajo (s)</label>
                          <div className="ios-stepper" style={{height:'38px'}}>
                            <button type="button" className="ios-stepper-btn" onClick={() => updateExerciseInDay(currentDay, index, 'work_seconds', Math.max(5, (ex.work_seconds || 30) - 5))}>−</button>
                            <input type="number" inputMode="numeric" min="5" step="5" className="ios-stepper-input" style={{fontSize:'15px'}} value={ex.work_seconds ?? 30} onChange={(e) => updateExerciseInDay(currentDay, index, 'work_seconds', parseInt(e.target.value) || 5)} />
                            <button type="button" className="ios-stepper-btn plus" onClick={() => updateExerciseInDay(currentDay, index, 'work_seconds', (ex.work_seconds || 30) + 5)}>+</button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Reps</label>
                          <div className="ios-stepper" style={{height:'38px'}}>
                            <button type="button" className="ios-stepper-btn" onClick={() => updateExerciseInDay(currentDay, index, 'reps', Math.max(1, ex.reps - 1))}>−</button>
                            <input type="number" inputMode="numeric" min="1" className="ios-stepper-input" style={{fontSize:'15px'}} value={ex.reps} onChange={(e) => updateExerciseInDay(currentDay, index, 'reps', parseInt(e.target.value) || 1)} />
                            <button type="button" className="ios-stepper-btn plus" onClick={() => updateExerciseInDay(currentDay, index, 'reps', ex.reps + 1)}>+</button>
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Descanso (s)</label>
                        <div className="ios-stepper" style={{height:'38px'}}>
                          <button type="button" className="ios-stepper-btn" onClick={() => updateExerciseInDay(currentDay, index, 'rest_seconds', Math.max(0, ex.rest_seconds - 15))}>−</button>
                          <input type="number" inputMode="numeric" min="0" step="15" className="ios-stepper-input" style={{fontSize:'15px'}} value={ex.rest_seconds} onChange={(e) => updateExerciseInDay(currentDay, index, 'rest_seconds', parseInt(e.target.value) || 0)} />
                          <button type="button" className="ios-stepper-btn plus" onClick={() => updateExerciseInDay(currentDay, index, 'rest_seconds', ex.rest_seconds + 15)}>+</button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Fila 3: notas */}
                  <input
                    type="text"
                    value={ex.notes}
                    onChange={(e) => updateExerciseInDay(currentDay, index, 'notes', e.target.value)}
                    className="input"
                    style={{height:'34px',padding:'4px 10px',fontSize:'12px',background:'var(--card-bg)',border:'1px solid var(--card-border)'}}
                    placeholder="Notas opcionales (ej: al fallo, agarre...)"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="footer-actions">
        <button onClick={goToList} className="nrc-pill-btn secondary" style={{ flex: 0.8, justifyContent: 'center' }}>Cancelar</button>
        <button
          onClick={handleSave}
          disabled={saving || !formData.name.trim()}
          className={`nrc-pill-btn${!formData.name.trim() ? ' is-disabled-flat' : ''}`}
          style={{ flex: 1.4, justifyContent: 'center' }}
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {formData.id ? 'Guardar Cambios' : 'Crear Rutina'}
        </button>
      </div>
    </div>
  )

  return (
    <div
      ref={setMonoRoot}
      className="app-container nrc-mono"
      style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}
    >
      {view === 'list' ? (
        <>
          <div className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}>
            <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
              {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
            </button>
            <span className="nrc-sticky-title">Rutinas</span>
            <div className="nrc-top-bar-actions">
              <HeaderSyncIndicator />
              <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
                {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
              </button>
            </div>
          </div>
          <div className="nrc-large-title-block">
            <div className="nrc-large-title-row">
              <div>
                <h1 className="nrc-page-title">Rutinas</h1>
                <p className="nrc-page-subtitle">Planes de entrenamiento</p>
              </div>
              <button type="button" onClick={goToCreate} className="nrc-add-btn" title="Nueva rutina">
                <Plus size={20} strokeWidth={2} />
              </button>
            </div>
          </div>
          <PullToRefresh onRefresh={loadData}>
            <main className="main-container nrc-routine-list">
              {loading ? <div className="loading"><Loader2 className="w-8 h-8 animate-spin" /></div> : renderListView()}
            </main>
          </PullToRefresh>
        </>
      ) : (
        <>
          <div className="nrc-top-bar is-compact">
            <button onClick={goToList} className="nrc-icon-btn" title="Cancelar">
              <ArrowLeft size={20} />
            </button>
            <span className="nrc-sticky-title">{formData.id ? 'Editar rutina' : 'Nueva rutina'}</span>
            <div style={{ width: 36 }} />
          </div>
          <PullToRefresh onRefresh={loadData} disabled>
            <main className="main-container" style={{ paddingTop: 16, paddingBottom: 120 }}>
              {loading ? <div className="loading"><Loader2 className="w-8 h-8 animate-spin" /></div> : renderCreateView()}
            </main>
          </PullToRefresh>
        </>
      )}

      <RoutineDetailSheet
        container={monoRoot}
        routine={sheetRoutineObj}
        coverUrl={sheetRoutineObj ? ((sheetRoutine.isCommunity ? communityCovers : myCovers)[sheetRoutineObj.id] || DEFAULT_COVER) : undefined}
        exercises={exercises}
        isCommunity={!!sheetRoutine?.isCommunity}
        isOwnPublicRoutine={!!sheetRoutine?.isCommunity && sheetRoutineObj?.user_id === user?.id}
        needsUpdate={!!sheetRoutine?.isCommunity && !!sheetRoutineObj && sheetRoutineObj.user_id !== user?.id && hasUpdate(sheetRoutineObj)}
        alreadySaved={!!sheetRoutine?.isCommunity && !!sheetRoutineObj && sheetRoutineObj.user_id !== user?.id && !hasUpdate(sheetRoutineObj) && !!savedCopiesMap[sheetRoutineObj.id]}
        copying={!!sheetRoutineObj && copying === sheetRoutineObj.id}
        isActive={!!sheetRoutineObj && activeRoutineId === sheetRoutineObj.id}
        canEdit={!!sheetRoutineObj && !sheetRoutine.isCommunity && !sheetRoutineObj.is_system && !sheetRoutineObj.source_routine_id}
        onClose={closeSheet}
        onActivate={() => sheetRoutineObj && toggleActiveRoutine(sheetRoutineObj.id)}
        onEdit={() => { if (sheetRoutineObj) { closeSheet(); goToEdit(sheetRoutineObj) } }}
        onStartToday={() => { closeSheet(); navigateTo('workouts') }}
        onSave={() => sheetRoutineObj && handleSaveFromCommunity(sheetRoutineObj)}
        onOpenExercise={(ex) => {
          const found = getExercise(ex.exercise_id) || {
            id: ex.exercise_id,
            name: getExerciseName(ex.exercise_id),
            muscle_group: getExerciseMuscleGroup(ex.exercise_id),
            description: ex.notes || ''
          }
          setDetailExercise(found)
        }}
      />

      {showQuickCreate && (
        <div className="modal-overlay" onClick={() => setShowQuickCreate(null)}>
          <div className="modal" style={{maxWidth:340}} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Nuevo ejercicio</h2>
              <button type="button" onClick={() => setShowQuickCreate(null)} className="icon-btn"><X size={16}/></button>
            </div>
            <div style={{display:'flex',flexDirection:'column',gap:12}}>
              <div>
                <label className="label">Nombre</label>
                <input
                  className="input"
                  placeholder="Ej. Press banca inclinado"
                  value={quickForm.name}
                  onChange={e => setQuickForm(p => ({...p, name: e.target.value}))}
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Grupo muscular</label>
                <select
                  className="input"
                  value={quickForm.muscle_group}
                  onChange={e => setQuickForm(p => ({...p, muscle_group: e.target.value}))}
                >
                  {MUSCLE_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Descripción <span style={{color:'var(--gray-500)',fontWeight:400}}>(opcional)</span></label>
                <input
                  className="input"
                  placeholder="Ej. Agarre cerrado, codos a 45°"
                  value={quickForm.description}
                  onChange={e => setQuickForm(p => ({...p, description: e.target.value}))}
                />
              </div>
              {quickError && <p style={{fontSize:13,color:'var(--error)',margin:0}}>{quickError}</p>}
              <button
                className="btn"
                style={{width:'100%',marginTop:4}}
                onClick={() => saveQuickExercise(showQuickCreate)}
                disabled={quickSaving}
              >
                {quickSaving ? <Loader2 size={14} style={{animation:'spin 1s linear infinite'}} /> : <Plus size={14} />}
                {quickSaving ? 'Guardando...' : 'Crear y asignar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {replicateDayModal && (
        <div className="modal-overlay" onClick={() => setReplicateDayModal(false)}>
          <div className="modal" style={{maxWidth:'380px',width:'90vw'}} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Replicar {getDayLabel(currentDay)}</h2>
                <p style={{fontSize:'14px',color:'var(--gray-400)',marginTop:'4px'}}>Los ejercicios del día destino serán reemplazados</p>
              </div>
              <button onClick={() => setReplicateDayModal(false)} className="icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <div style={{display:'flex',flexDirection:'column',gap:'8px',padding:'16px'}}>
              {DAYS_OF_WEEK.filter(d => d.value !== currentDay).map(day => {
                const count = formData.schedule[day.value].length
                return (
                  <button
                    key={day.value}
                    onClick={() => replicateDayTo(day.value)}
                    style={{
                      display:'flex',alignItems:'center',justifyContent:'space-between',
                      minHeight:'44px',
                      padding:'12px 16px',borderRadius:'var(--radius-sm)',border:'1px solid var(--gray-700)',
                      background:'var(--gray-800)',cursor:'pointer',color:'var(--gray-200)',fontSize:'14px',fontWeight:500,
                      transition:'border-color 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--gold)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--gray-700)'}
                  >
                    <span>{day.label}</span>
                    {count > 0
                      ? <span style={{fontSize:'12px',color:'var(--gray-400)'}}>{count} ejercicio{count !== 1 ? 's' : ''} (se reemplazarán)</span>
                      : <span style={{fontSize:'12px',color:'var(--gray-500)'}}>Vacío</span>
                    }
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {pendingRoutineSwitch && (
        <div className="nrc-confirm-overlay" onClick={() => setPendingRoutineSwitch(null)}>
          <div className="nrc-confirm-card" onClick={e => e.stopPropagation()}>
            <p className="nrc-confirm-text">
              ¿Cambiar a <strong>{routines.find(r => r.id === pendingRoutineSwitch)?.name}</strong> esta semana? Tu entrenamiento de hoy queda igual en el historial.
            </p>
            <div className="nrc-confirm-actions">
              <button type="button" className="nrc-confirm-btn" onClick={() => setPendingRoutineSwitch(null)}>Cancelar</button>
              <button type="button" className="nrc-confirm-btn primary" onClick={confirmRoutineSwitch}>Cambiar</button>
            </div>
          </div>
        </div>
      )}

      {cardMenuRoutine && (() => {
        const r = cardMenuRoutine
        const isActive = activeRoutineId === r.id
        const canEdit = !r.is_system && !r.source_routine_id
        return (
          <BottomSheet isOpen onClose={() => setCardMenuRoutine(null)} title={r.name}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {canEdit && (
                <button type="button" className="exercise-menu-item" onClick={() => { setCardMenuRoutine(null); goToEdit(r) }}>
                  <Edit2 size={17} /><span>Editar rutina</span>
                </button>
              )}
              <button type="button" className="exercise-menu-item" onClick={() => { setCardMenuRoutine(null); toggleActiveRoutine(r.id) }}>
                <Star size={17} fill={isActive ? 'currentColor' : 'none'} /><span>{isActive ? 'Quitar como activa' : 'Activar esta semana'}</span>
              </button>
              {!r.is_system && (
                <button type="button" className="exercise-menu-item danger" onClick={() => { setCardMenuRoutine(null); handleDelete(r.id, () => closeSheet()) }}>
                  <Trash2 size={17} /><span>Eliminar</span>
                </button>
              )}
            </div>
          </BottomSheet>
        )
      })()}

      {detailExercise && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'var(--black)',
            overflowY: 'auto',
            padding: '0 16px 40px',
          }}
        >
          <div style={{ maxWidth: '520px', margin: '0 auto' }}>
            <ExerciseDetailModal
              exercise={detailExercise}
              onClose={() => setDetailExercise(null)}
              onAskCoach={() => {
                setDetailExercise(null)
                navigateTo('coach')
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
