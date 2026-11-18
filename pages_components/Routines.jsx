'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { routineService, DAYS_OF_WEEK } from '@/services/routines'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import { workoutService } from '@/services/workouts'
import { Dumbbell, Plus, Edit2, Trash2, Calendar, X, ArrowLeft, Loader2, ChevronRight, ChevronLeft, Save, LogOut, User, Target, Dumbbell as DumbbellIcon, Clock, XCircle, Star, Sun, Moon, Video, Globe, Lock, Copy, Users, Search, Info } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import { cacheSet, cacheGet } from '@/services/dataCache'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'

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

export default function Routines({ navigateTo, onLogout }) {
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
  const [selectedRoutine, setSelectedRoutine] = useState(null)
  const [detailDay, setDetailDay] = useState('all')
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
  const [previewRoutine, setPreviewRoutine] = useState(null)
  const [activeRoutineId, setActiveRoutineId] = useState(() => { const stored = localStorage.getItem('activeRoutineId'); return stored ? parseInt(stored) : null })
  const [pendingRoutineSwitch, setPendingRoutineSwitch] = useState(null)
  const { theme, toggleTheme } = useTheme()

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
      setPreviewRoutine(null)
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
  const goToList = () => { setError(''); setView('list'); setSelectedRoutine(null); setDetailDay('all'); setFormData(EMPTY_ROUTINE_DATA) }
  const goToDetail = (routine) => { setError(''); setSelectedRoutine(routine); setDetailDay('all'); setView('detail') }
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

  const handleDelete = async (id) => { if (!confirm('Estas seguro de eliminar esta rutina?')) return; if (!navigator.onLine) { setError('Sin conexión — no se puede eliminar ahora'); return } try { await routineService.delete(id); await loadData() } catch (err) { setError('Error al eliminar rutina') } }

  const DAY_ABBR = { monday:'L', tuesday:'M', wednesday:'X', thursday:'J', friday:'V', saturday:'S', sunday:'D' }
  const getActiveDays  = (schedule) => DAYS_OF_WEEK.filter(d => (schedule?.[d.value]||[]).length > 0).length
  const getMuscleGroups = (schedule) => {
    const groups = new Set()
    if (!schedule) return []
    Object.values(schedule).forEach(dayExs => dayExs.forEach(ex => {
      const g = exercises.find(e => e.id === parseInt(ex.exercise_id))?.muscle_group
      if (g) groups.add(g)
    }))
    return [...groups].slice(0, 4)
  }

  const renderRoutineCard = (routine, isCommunity = false) => {
    const isActive = activeRoutineId === routine.id
    const activeDays = getActiveDays(routine.schedule)
    const totalEx = getTotalExercises(routine.schedule)
    const groups = getMuscleGroups(routine.schedule)
    return (
      <div
        key={routine.id}
        className={`card${isActive ? ' active' : ''}`}
        onClick={() => isCommunity ? setPreviewRoutine(routine) : goToDetail(routine)}
        style={{
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          padding: '20px',
          border: isActive ? '1px solid var(--border-gold)' : undefined,
          background: isActive ? 'var(--gold-tint)' : undefined
        }}
      >
        {/* Header: nombre + badges */}
        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:'12px'}}>
          <div style={{minWidth:0}}>
            <div style={{display:'flex',alignItems:'center',gap:'6px',flexWrap:'wrap',marginBottom:'8px'}}>
              {isActive && <span className="badge badge-gold" style={{fontSize:'11px',padding:'3px 10px',display:'inline-flex',alignItems:'center',gap:'3px'}}><Star className="w-3 h-3" />Activa</span>}
              {routine.is_system && <span className="badge" style={{fontSize:'11px',padding:'3px 10px',opacity:0.7}}>Demo</span>}
              {!isCommunity && !routine.is_system && (
                routine.source_routine_id ? (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'rgba(99,102,241,0.15)',color:'#818cf8',border:'1px solid rgba(129,140,248,0.3)'}}>
                    <Users className="w-3 h-3" />Comunidad
                  </span>
                ) : routine.is_public ? (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'rgba(34,197,94,0.15)',color:'#4ade80',border:'1px solid rgba(74,222,128,0.3)'}}>
                    <Globe className="w-3 h-3" />Pública
                  </span>
                ) : (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'var(--gray-800)',color:'var(--gray-500)',border:'1px solid var(--gray-700)'}}>
                    <Lock className="w-3 h-3" />Privada
                  </span>
                )
              )}
              {isCommunity && (
                <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'var(--gray-800)',color:'var(--gray-500)',border:'1px solid var(--gray-700)'}}>
                  <User className="w-3 h-3" />@{routine.creator_username || '?'}
                </span>
              )}
            </div>
            <h3 style={{fontFamily:'var(--font-display)',fontSize:'17px',fontWeight:700,color:'var(--white)',letterSpacing:'-0.3px',lineHeight:1.3}}>{routine.name}</h3>
          </div>
          {!isCommunity && (
            <div style={{display:'flex',gap:'6px',flexShrink:0}} onClick={e => e.stopPropagation()}>
              {!routine.is_system && !routine.source_routine_id && <button onClick={() => goToEdit(routine)} className="action-icon" title="Editar"><Edit2 className="w-4 h-4" /></button>}
              {!routine.is_system && <button onClick={() => handleDelete(routine.id)} className="action-icon delete" title="Eliminar"><Trash2 className="w-4 h-4" /></button>}
            </div>
          )}
        </div>

        {/* Descripción */}
        {routine.description && (
          <p style={{fontSize:'13px',color:'var(--gray-400)',lineHeight:1.6,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{routine.description}</p>
        )}

        {/* Dots de días */}
        <div style={{display:'flex',gap:'6px'}}>
          {DAYS_OF_WEEK.map(d => {
            const hasEx = (routine.schedule?.[d.value]||[]).length > 0
            return (
              <div key={d.value} title={d.label} style={{
                width:'30px',height:'30px',borderRadius:'50%',
                display:'flex',alignItems:'center',justifyContent:'center',
                fontSize:'11px',fontWeight:700,
                background: hasEx ? 'var(--gold)' : 'var(--gray-800)',
                color: hasEx ? 'var(--black)' : 'var(--gray-600)',
                border: hasEx ? 'none' : '1px solid var(--gray-700)',
              }}>
                {DAY_ABBR[d.value]}
              </div>
            )
          })}
        </div>

        {/* Stats */}
        <div style={{display:'flex',gap:'20px',fontSize:'13px',color:'var(--gray-400)'}}>
          <span style={{display:'flex',alignItems:'center',gap:'5px'}}><DumbbellIcon className="w-4 h-4" />{totalEx} ejercicios</span>
          <span style={{display:'flex',alignItems:'center',gap:'5px'}}><Calendar className="w-4 h-4" />{activeDays} días/sem</span>
        </div>

        {/* Grupos musculares */}
        {groups.length > 0 && (
          <div style={{display:'flex',gap:'6px',flexWrap:'wrap'}}>
            {groups.map(g => (
              <span key={g} style={{fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'var(--gray-800)',color:'var(--gray-400)',border:'1px solid var(--gray-700)'}}>{g}</span>
            ))}
          </div>
        )}

        {/* Footer: acciones */}
        <div style={{display:'flex',gap:'8px',marginTop:'auto',paddingTop:'14px',borderTop:'1px solid var(--gray-800)'}} onClick={e => e.stopPropagation()}>
          {isCommunity ? (
            routine.user_id === user?.id ? (
              <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:'6px',fontSize:'13px',color:'var(--gray-500)'}}>
                <Globe className="w-4 h-4" style={{color:'#4ade80'}} />
                Tu rutina pública
              </div>
            ) : hasUpdate(routine) ? (
              <button
                onClick={(e) => { e.stopPropagation(); handleSaveFromCommunity(routine) }}
                disabled={copying === routine.id}
                className="btn"
                style={{flex:1,fontSize:'13px',padding:'8px',justifyContent:'center',background:'rgba(251,191,36,0.15)',borderColor:'var(--gold)',color:'var(--gold)'}}
              >
                {copying === routine.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronRight className="w-4 h-4" />}
                {copying === routine.id ? 'Actualizando...' : 'Actualización disponible'}
              </button>
            ) : savedCopiesMap[routine.id] ? (
              <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:'6px',fontSize:'13px',color:'var(--gray-500)'}}>
                <Save className="w-4 h-4" />
                Ya guardada
              </div>
            ) : (
              <button
                onClick={(e) => { e.stopPropagation(); handleSaveFromCommunity(routine) }}
                disabled={copying === routine.id}
                className="btn"
                style={{flex:1,fontSize:'13px',padding:'8px',justifyContent:'center'}}
              >
                {copying === routine.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {copying === routine.id ? 'Guardando...' : 'Guardar rutina'}
              </button>
            )
          ) : (
            <>
              <button
                onClick={() => toggleActiveRoutine(routine.id)}
                className="btn btn-secondary"
                style={{
                  flex: 1, fontSize: '12px', padding: '8px 12px', justifyContent: 'center', borderRadius: 999, fontWeight: 700,
                  ...(isActive ? { borderColor: 'var(--gold)', color: 'var(--gold)', background: 'rgba(var(--gold-rgb), 0.12)' } : {})
                }}
              >
                <Star className="w-3.5 h-3.5" style={isActive ? { fill: 'var(--gold)' } : {}} />
                {isActive ? 'Rutina activa' : 'Usar esta semana'}
              </button>
              <button onClick={() => goToDetail(routine)} className="btn btn-secondary" style={{ fontSize: '12px', padding: '8px 12px', borderRadius: 999 }}>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  const renderListView = () => (
    <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
      {/* Tabs (Pill Segmented Control) */}
      <div style={{
        display: 'flex', gap: '6px', marginBottom: '8px', padding: '4px',
        background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)',
        borderRadius: 999, overflowX: 'auto', WebkitOverflowScrolling: 'touch'
      }}>
        <button
          type="button"
          onClick={() => setListTab('mine')}
          style={{
            flex: 1, padding: '9px 16px', fontSize: '12px', fontWeight: listTab === 'mine' ? 700 : 600,
            borderRadius: 999, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', whiteSpace: 'nowrap',
            background: listTab === 'mine' ? 'var(--gold)' : 'transparent',
            color: listTab === 'mine' ? 'var(--btn-text)' : 'var(--gray-300)',
            transition: 'all 0.2s ease'
          }}
        >
          <User className="w-4 h-4" />
          <span>Mis Rutinas</span>
          {routines.length > 0 && (
            <span style={{
              fontSize: '11px', padding: '1px 8px', borderRadius: 999,
              background: listTab === 'mine' ? 'rgba(0,0,0,0.2)' : 'var(--surface)',
              color: listTab === 'mine' ? 'var(--btn-text)' : 'var(--gray-400)',
              fontWeight: 700
            }}>
              {routines.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setListTab('community')}
          style={{
            flex: 1, padding: '9px 16px', fontSize: '12px', fontWeight: listTab === 'community' ? 700 : 600,
            borderRadius: 999, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', whiteSpace: 'nowrap',
            background: listTab === 'community' ? 'var(--gold)' : 'transparent',
            color: listTab === 'community' ? 'var(--btn-text)' : 'var(--gray-300)',
            transition: 'all 0.2s ease'
          }}
        >
          <Users className="w-4 h-4" />
          <span>Comunidad</span>
          {publicRoutines.length > 0 && (
            <span style={{
              fontSize: '11px', padding: '1px 8px', borderRadius: 999,
              background: listTab === 'community' ? 'rgba(0,0,0,0.2)' : 'var(--surface)',
              color: listTab === 'community' ? 'var(--btn-text)' : 'var(--gray-400)',
              fontWeight: 700
            }}>
              {publicRoutines.length}
            </span>
          )}
        </button>
      </div>

      {listTab === 'mine' && (
        <>
          {routines.length === 0 ? (
            <div className="empty">
              <Target className="w-16 h-16 empty-icon" />
              <p className="empty-text">No tienes rutinas creadas</p>
              <button onClick={goToCreate} className="btn"><Plus className="w-5 h-5" />Crear tu primera rutina</button>
            </div>
          ) : (
            <>
              {activeRoutineId ? (
                <div className="card" style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px',
                  padding: '14px 18px', border: '1px solid var(--border-gold)',
                  background: 'var(--gold-tint)', flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%', background: 'var(--gold)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                      <Star className="w-4 h-4" style={{ color: 'var(--btn-text)', fill: 'var(--btn-text)' }} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--gold)' }}>
                        RUTINA ACTIVA ESTA SEMANA
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--white)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {routines.find(r => r.id === parseInt(activeRoutineId))?.name || 'Rutina en curso'}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--gray-300)', fontWeight: 600 }}>
                    Vinculada a Entrenamientos
                  </span>
                </div>
              ) : (
                <div className="card" style={{
                  display: 'flex', alignItems: 'center', gap: '14px',
                  padding: '14px 18px', border: '1px dashed var(--border-subtle)',
                  background: 'var(--surface-subtle)'
                }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%', background: 'var(--surface)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    border: '1px solid var(--border-subtle)'
                  }}>
                    <Target className="w-4 h-4" style={{ color: 'var(--gray-400)' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--white)' }}>Ninguna rutina activa</div>
                    <p style={{ fontSize: '12px', color: 'var(--gray-400)', margin: '2px 0 0 0' }}>Pulsa "Usar esta semana" en la rutina que quieras entrenar hoy</p>
                  </div>
                </div>
              )}
              <div className="grid-1 grid-md-2 grid-lg-3">
                {routines.map(r => renderRoutineCard(r, false))}
              </div>
            </>
          )}
        </>
      )}

      {listTab === 'community' && (
        <>
          <div className="card" style={{
            display: 'flex', alignItems: 'center', gap: '14px',
            padding: '14px 18px', border: '1px solid var(--border-subtle)',
            background: 'var(--surface-subtle)'
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%', background: 'var(--surface)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              border: '1px solid var(--border-subtle)'
            }}>
              <Globe className="w-4 h-4" style={{ color: 'var(--gold)' }} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--white)' }}>Rutinas de la comunidad</div>
              <p style={{ fontSize: '12px', color: 'var(--gray-400)', margin: '2px 0 0 0' }}>Copia cualquier rutina pública a tu biblioteca para empezar a entrenarla</p>
            </div>
          </div>
          {publicRoutines.length === 0 ? (
            <div className="empty">
              <Users className="w-16 h-16 empty-icon" />
              <p className="empty-text">Aún no hay rutinas públicas de otros usuarios</p>
              <p style={{fontSize:'13px',color:'var(--gray-500)',textAlign:'center'}}>Comparte la tuya marcándola como pública al crearla</p>
            </div>
          ) : (
            <div className="grid-1 grid-md-2 grid-lg-3">
              {publicRoutines.map(r => renderRoutineCard(r, true))}
            </div>
          )}
        </>
      )}
    </div>
  )

  const renderDetailView = () => {
    const routine = routines.find(r => r.id === selectedRoutine?.id) || selectedRoutine
    if (!routine) return null
    const isActive = activeRoutineId === routine.id
    const activeDays = getActiveDays(routine.schedule)
    const totalEx = getTotalExercises(routine.schedule)
    const groups = getMuscleGroups(routine.schedule)
    const daysToRender = detailDay === 'all'
      ? DAYS_OF_WEEK
      : DAYS_OF_WEEK.filter(d => d.value === detailDay)

    return (
      <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
        {/* Header card de la rutina */}
        <div className="card" style={{padding:'16px 18px'}}>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:'12px',flexWrap:'wrap'}}>
            <div style={{minWidth:0,flex:'1 1 260px'}}>
              {/* Badges */}
              <div style={{display:'flex',alignItems:'center',gap:'6px',flexWrap:'wrap',marginBottom:'8px'}}>
                {isActive && (
                  <span className="badge badge-gold" style={{fontSize:'11px',padding:'3px 10px',display:'inline-flex',alignItems:'center',gap:'4px'}}>
                    <Star className="w-3 h-3" />Activa
                  </span>
                )}
                {routine.is_system && (
                  <span className="badge" style={{fontSize:'11px',padding:'3px 10px',opacity:0.8}}>Demo</span>
                )}
                {routine.source_routine_id ? (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'rgba(99,102,241,0.15)',color:'#818cf8',border:'1px solid rgba(129,140,248,0.3)'}}>
                    <Users className="w-3 h-3" />Comunidad
                  </span>
                ) : routine.is_public ? (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'rgba(34,197,94,0.15)',color:'#4ade80',border:'1px solid rgba(74,222,128,0.3)'}}>
                    <Globe className="w-3 h-3" />Pública
                  </span>
                ) : (
                  <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',padding:'3px 10px',borderRadius:'4px',background:'var(--gray-800)',color:'var(--gray-500)',border:'1px solid var(--gray-700)'}}>
                    <Lock className="w-3 h-3" />Privada
                  </span>
                )}
              </div>

              {/* Título de la rutina (sin duplicar botón atrás) */}
              <h1 style={{
                fontFamily:'var(--font-display)',
                fontSize:'clamp(20px, 4vw, 26px)',
                fontWeight:700,
                color:'var(--white)',
                letterSpacing:'-0.4px',
                lineHeight:1.25,
                margin:0,
                wordBreak:'break-word'
              }}>
                {routine.name}
              </h1>

              {routine.description && (
                <p style={{fontSize:'13px',color:'var(--gray-400)',marginTop:'6px',marginBottom:0,lineHeight:1.5}}>
                  {routine.description}
                </p>
              )}
            </div>

            {/* Acciones principales */}
            <div style={{display:'flex',alignItems:'center',gap:'8px',flexWrap:'wrap',alignSelf:'flex-start'}}>
              <button
                type="button"
                onClick={() => toggleActiveRoutine(routine.id)}
                className={`btn btn-sm ${isActive ? 'btn-secondary' : ''}`}
                style={{
                  display:'inline-flex',
                  alignItems:'center',
                  gap:'5px',
                  borderRadius:'999px',
                  fontSize:'12px',
                  padding:'6px 14px'
                }}
              >
                <Star className="w-3.5 h-3.5" style={{color: isActive ? 'var(--gold)' : undefined}} />
                {isActive ? 'Desactivar' : 'Activar rutina'}
              </button>
              {!routine.is_system && !routine.source_routine_id && (
                <button
                  type="button"
                  onClick={() => goToEdit(routine)}
                  className="btn btn-secondary btn-sm"
                  style={{
                    display:'inline-flex',
                    alignItems:'center',
                    gap:'5px',
                    borderRadius:'999px',
                    fontSize:'12px',
                    padding:'6px 14px'
                  }}
                >
                  <Edit2 className="w-3.5 h-3.5" />Editar
                </button>
              )}
            </div>
          </div>

          {/* Estadísticas rápidas */}
          <div style={{
            display:'flex',
            alignItems:'center',
            gap:'12px 18px',
            flexWrap:'wrap',
            marginTop:'12px',
            paddingTop:'12px',
            borderTop:'1px solid var(--gray-800)',
            fontSize:'12.5px',
            color:'var(--gray-400)'
          }}>
            <span style={{display:'inline-flex',alignItems:'center',gap:'5px'}}>
              <DumbbellIcon className="w-4 h-4" style={{color:'var(--gold)'}} />
              <strong style={{color:'var(--white)'}}>{totalEx}</strong> ejercicios
            </span>
            <span style={{display:'inline-flex',alignItems:'center',gap:'5px'}}>
              <Calendar className="w-4 h-4" style={{color:'var(--gold)'}} />
              <strong style={{color:'var(--white)'}}>{activeDays}</strong> días/semana
            </span>
            {groups.length > 0 && (
              <div style={{display:'flex',gap:'5px',flexWrap:'wrap',alignItems:'center'}}>
                {groups.map(g => (
                  <span key={g} style={{fontSize:'11px',padding:'2px 8px',borderRadius:'4px',background:'var(--gray-800)',color:'var(--gray-400)',border:'1px solid var(--gray-700)'}}>{g}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Selector de días (pills) para facilitar navegación en móvil y escritorio */}
        <div style={{
          display:'flex',
          gap:'6px',
          overflowX:'auto',
          paddingBottom:'4px',
          WebkitOverflowScrolling:'touch',
          scrollbarWidth:'none'
        }}>
          <button
            type="button"
            onClick={() => setDetailDay('all')}
            className={`tab ${detailDay === 'all' ? 'active' : ''}`}
            style={{padding:'6px 13px',fontSize:'12px',borderRadius:'999px',whiteSpace:'nowrap',flexShrink:0}}
          >
            Todos
            <span className="tab-count" style={{marginLeft:'5px'}}>{totalEx}</span>
          </button>
          {DAYS_OF_WEEK.map((day) => {
            const count = (routine.schedule?.[day.value] || []).length
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => setDetailDay(day.value)}
                className={`tab ${detailDay === day.value ? 'active' : ''}`}
                style={{padding:'6px 12px',fontSize:'12px',borderRadius:'999px',whiteSpace:'nowrap',flexShrink:0}}
              >
                <span className="tab-day-full">{day.label}</span>
                <span className="tab-day-short">{day.label.substring(0,3)}</span>
                {count > 0 && <span className="tab-count" style={{marginLeft:'5px'}}>{count}</span>}
              </button>
            )
          })}
        </div>

        {/* Grid de días adaptado a móvil y pantallas grandes */}
        <div className={detailDay === 'all' ? 'grid-1 grid-md-2 grid-lg-3' : 'grid-1'} style={{gap:'12px'}}>
          {daysToRender.map((day) => {
            const dayExercises = routine.schedule?.[day.value] || []
            const dayDesc = routine.day_descriptions?.[day.value]
            const isRest = dayExercises.length === 0

            if (isRest && detailDay === 'all') {
              return (
                <div
                  key={day.value}
                  className="card"
                  style={{
                    padding:'12px 14px',
                    display:'flex',
                    flexDirection:'column',
                    opacity:0.65,
                    borderStyle:'dashed'
                  }}
                >
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                    <span style={{fontSize:'13px',fontWeight:600,display:'flex',alignItems:'center',gap:'6px',color:'var(--gray-300)'}}>
                      <Calendar className="w-3.5 h-3.5" style={{color:'var(--gray-500)'}} />
                      {day.label}
                    </span>
                    <span style={{fontSize:'11px',color:'var(--gray-500)',fontWeight:500}}>
                      Descanso
                    </span>
                  </div>
                  {dayDesc && (
                    <p style={{fontSize:'11.5px',color:'var(--gray-400)',marginTop:'4px',marginBottom:0,lineHeight:1.35}}>{dayDesc}</p>
                  )}
                </div>
              )
            }

            return (
              <div
                key={day.value}
                className="card"
                style={{padding:'16px',display:'flex',flexDirection:'column'}}
              >
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom: dayDesc ? '4px' : '10px'}}>
                  <span style={{fontSize:'14px',fontWeight:700,display:'flex',alignItems:'center',gap:'6px',color:'var(--white)'}}>
                    <Calendar className="w-4 h-4" style={{color: isRest ? 'var(--gray-500)' : 'var(--gold)'}} />
                    {day.label}
                  </span>
                  <span style={{fontSize:'11.5px',color: isRest ? 'var(--gray-500)' : 'var(--gray-400)',fontWeight:500}}>
                    {isRest ? 'Descanso' : `${dayExercises.length} ejercicio${dayExercises.length > 1 ? 's' : ''}`}
                  </span>
                </div>

                {dayDesc && (
                  <p style={{fontSize:'12px',color:'var(--gray-400)',marginBottom:'10px',lineHeight:1.4}}>{dayDesc}</p>
                )}

                {isRest ? (
                  <p className="text-center" style={{color:'var(--gray-500)',fontSize:'13px',padding:'24px 0',margin:0}}>
                    Día programado de descanso
                  </p>
                ) : (
                  <div style={{display:'flex',flexDirection:'column',gap:'8px'}}>
                    {dayExercises.map((ex, index) => (
                      <div
                        key={index}
                        style={{
                          background:'var(--gray-800)',
                          borderRadius:'var(--radius-sm)',
                          padding:'10px 12px',
                          border:'1px solid var(--gray-700)'
                        }}
                      >
                        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:'8px',marginBottom:'6px'}}>
                          <div style={{flex:1,minWidth:0}}>
                            <span style={{fontSize:'13.5px',fontWeight:600,color:'var(--white)',wordBreak:'break-word',lineHeight:1.3,display:'block'}}>
                              {getExerciseName(ex.exercise_id)}
                            </span>
                            {getExerciseMuscleGroup(ex.exercise_id) && (
                              <span style={{fontSize:'11px',color:'var(--gray-400)',marginTop:'2px',display:'inline-block'}}>
                                {getExerciseMuscleGroup(ex.exercise_id)}
                              </span>
                            )}
                          </div>
                          <div style={{display:'flex',alignItems:'center',gap:'5px',flexShrink:0}}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const found = getExercise(ex.exercise_id) || {
                                  id: ex.exercise_id,
                                  name: getExerciseName(ex.exercise_id),
                                  muscle_group: getExerciseMuscleGroup(ex.exercise_id),
                                  description: ex.notes || ''
                                }
                                setDetailExercise(found)
                              }}
                              style={{
                                display:'inline-flex',
                                alignItems:'center',
                                gap:'3px',
                                fontSize:'11px',
                                color:'var(--gold)',
                                background:'rgba(var(--gold-rgb), 0.1)',
                                border:'1px solid rgba(var(--gold-rgb), 0.3)',
                                borderRadius:'4px',
                                padding:'3px 6px',
                                cursor:'pointer',
                                fontWeight:500,
                                flexShrink:0
                              }}
                              title="Ver información y técnica del ejercicio"
                            >
                              <Info className="w-3.5 h-3.5" />
                              Info
                            </button>
                            <a
                              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(getExerciseName(ex.exercise_id) + ' ejercicio gym tecnica')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'11px',color:'#e57373',background:'rgba(229, 115, 115, 0.1)',border:'1px solid rgba(229, 115, 115, 0.3)',borderRadius:'4px',padding:'3px 6px',textDecoration:'none',flexShrink:0}}
                              onClick={e => e.stopPropagation()}
                            >
                              <Video className="w-3 h-3" />
                              Ver
                            </a>
                          </div>
                        </div>

                        {/* Fila de métricas */}
                        <div style={{display:'flex',alignItems:'center',gap:'8px 12px',flexWrap:'wrap',fontSize:'11.5px',color:'var(--gray-300)'}}>
                          {getExerciseDisplayMode(ex) === 'cardio' ? (
                            <span style={{display:'inline-flex',alignItems:'center',gap:'4px'}}><Clock className="w-3.5 h-3.5" style={{color:'var(--gold)'}} />{ex.duration_minutes || 30} min</span>
                          ) : getExerciseDisplayMode(ex) === 'time' ? (
                            <>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px'}}><Target className="w-3.5 h-3.5" style={{color:'var(--gold)'}} />{ex.sets} series</span>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px'}}><Clock className="w-3.5 h-3.5" style={{color:'var(--gold)'}} />{ex.work_seconds || ex.reps || 30}s trab.</span>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px',color:'var(--gray-400)'}}><Clock className="w-3.5 h-3.5" />{ex.rest_seconds}s desc.</span>
                            </>
                          ) : (
                            <>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px'}}><Target className="w-3.5 h-3.5" style={{color:'var(--gold)'}} />{ex.sets} series</span>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px'}}><DumbbellIcon className="w-3.5 h-3.5" style={{color:'var(--gold)'}} />{ex.reps} reps</span>
                              <span style={{display:'inline-flex',alignItems:'center',gap:'4px',color:'var(--gray-400)'}}><Clock className="w-3.5 h-3.5" />{ex.rest_seconds}s desc.</span>
                            </>
                          )}
                        </div>

                        {ex.notes && (
                          <p style={{fontSize:'11px',color:'var(--gray-400)',marginTop:'6px',paddingTop:'6px',borderTop:'1px solid var(--gray-700)',lineHeight:1.35,marginBottom:0}}>
                            {ex.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const renderCreateView = () => (
    <div style={{maxWidth:'850px',margin:'0 auto'}}>
      {/* Header */}
      <div style={{marginBottom:'14px'}}>
        <h2 className="page-title" style={{fontSize:'clamp(19px, 4vw, 23px)',marginBottom:0}}>
          {formData.id ? 'Editar Rutina' : 'Nueva Rutina'}
        </h2>
      </div>

      {error && <div className="error" style={{marginBottom:'12px'}}><span>{error}</span><button onClick={() => setError('')} className="error-close"><X className="w-4 h-4" /></button></div>}

      {/* Información básica */}
      <div className="card" style={{padding:'14px 16px',marginBottom:'12px'}}>
        <div className="card-title" style={{fontSize:'13px',marginBottom:'10px'}}>Información básica</div>
        <div className="grid-1 grid-md-2" style={{gap:'10px'}}>
          <div>
            <label className="label" style={{fontSize:'10.5px',marginBottom:'4px'}}>Nombre de la rutina *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              className="input"
              style={{height:'38px',padding:'8px 12px',fontSize:'14px'}}
              placeholder="Ej: Full Body Strength"
            />
          </div>
          <div>
            <label className="label" style={{fontSize:'10.5px',marginBottom:'4px'}}>Descripción</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              className="input"
              style={{height:'38px',padding:'8px 12px',fontSize:'14px'}}
              placeholder="Ej: Rutina de fuerza 4 días"
            />
          </div>
        </div>
        {/* Toggle comunidad */}
        <div style={{marginTop:'10px',paddingTop:'10px',borderTop:'1px solid var(--gray-800)'}}>
          <button
            type="button"
            onClick={() => setFormData({...formData, is_public: !formData.is_public})}
            style={{
              width:'100%',
              padding:'8px 12px',
              borderRadius:'var(--radius-sm)',
              border:'1px solid',
              cursor:'pointer',
              display:'flex',
              alignItems:'center',
              gap:'10px',
              fontSize:'12.5px',
              fontWeight:600,
              textAlign:'left',
              background: formData.is_public ? 'rgba(74,222,128,0.08)' : 'var(--gray-900)',
              borderColor: formData.is_public ? 'rgba(74,222,128,0.4)' : 'var(--gray-700)',
              color: formData.is_public ? '#4ade80' : 'var(--gray-400)',
            }}
          >
            <Users className="w-4 h-4" style={{flexShrink:0}} />
            <div style={{flex:1}}>
              <div>Comunidad</div>
              <div style={{fontSize:'11px',fontWeight:400,marginTop:'1px',color: formData.is_public ? 'rgba(74,222,128,0.7)' : 'var(--gray-600)'}}>
                {formData.is_public ? 'Visible para todos los usuarios' : 'Solo visible para ti'}
              </div>
            </div>
            <div style={{width:'18px',height:'18px',borderRadius:'50%',border:`2px solid ${formData.is_public ? '#4ade80' : 'var(--gray-600)'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              {formData.is_public && <div style={{width:'8px',height:'8px',borderRadius:'50%',background:'#4ade80'}} />}
            </div>
          </button>
        </div>
      </div>

      {/* Ejercicios por día */}
      <div className="card" style={{padding:'14px 16px'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'10px'}}>
          <div className="card-title" style={{fontSize:'13px',marginBottom:0}}>Ejercicios por día</div>
          <span style={{fontSize:'11.5px',color:'var(--gray-500)',fontWeight:500}}>Total: {getTotalExercises(formData.schedule)}</span>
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
                    background:'var(--gray-800)',
                    borderRadius:'var(--radius-sm)',
                    padding:'10px 12px',
                    border:'1px solid var(--gray-700)',
                    display:'flex',
                    flexDirection:'column',
                    gap:'8px'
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
                          height:'35px',
                          paddingLeft:'28px',
                          paddingRight: ex.exercise_id ? '28px' : '10px',
                          paddingTop:'6px',
                          paddingBottom:'6px',
                          fontSize:'13px'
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
                          <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:50,background:'var(--gray-800)',border:'1px solid var(--gray-700)',borderRadius:'var(--radius-sm)',marginTop:'2px'}}>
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
                        style={{height:'35px',padding:'6px 10px',fontSize:'14px'}}
                      />
                    </div>
                  ) : (
                    <div style={{display:'grid',gridTemplateColumns:'repeat(3, 1fr)',gap:'6px'}}>
                      <div>
                        <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Series</label>
                        <div style={{display:'flex',alignItems:'stretch',height:'34px',background:'var(--gray-900)',border:'1px solid var(--gray-700)',borderRadius:'var(--radius-sm)',overflow:'hidden'}}>
                          <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'sets', Math.max(1, ex.sets - 1))} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderRight:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>−</button>
                          <input type="number" min="1" value={ex.sets} onChange={(e) => updateExerciseInDay(currentDay, index, 'sets', parseInt(e.target.value) || 1)} style={{textAlign:'center',flex:1,width:'100%',background:'transparent',border:'none',color:'var(--white)',fontSize:'14px',fontWeight:600,padding:0,outline:'none'}} />
                          <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'sets', ex.sets + 1)} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderLeft:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>+</button>
                        </div>
                      </div>
                      {getExerciseDisplayMode(ex) === 'time' ? (
                        <div>
                          <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Trabajo (s)</label>
                          <div style={{display:'flex',alignItems:'stretch',height:'34px',background:'var(--gray-900)',border:'1px solid var(--gray-700)',borderRadius:'var(--radius-sm)',overflow:'hidden'}}>
                            <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'work_seconds', Math.max(5, (ex.work_seconds || 30) - 5))} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderRight:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>−</button>
                            <input type="number" min="5" step="5" value={ex.work_seconds ?? 30} onChange={(e) => updateExerciseInDay(currentDay, index, 'work_seconds', parseInt(e.target.value) || 5)} style={{textAlign:'center',flex:1,width:'100%',background:'transparent',border:'none',color:'var(--white)',fontSize:'14px',fontWeight:600,padding:0,outline:'none'}} />
                            <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'work_seconds', (ex.work_seconds || 30) + 5)} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderLeft:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>+</button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Reps</label>
                          <div style={{display:'flex',alignItems:'stretch',height:'34px',background:'var(--gray-900)',border:'1px solid var(--gray-700)',borderRadius:'var(--radius-sm)',overflow:'hidden'}}>
                            <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'reps', Math.max(1, ex.reps - 1))} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderRight:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>−</button>
                            <input type="number" min="1" value={ex.reps} onChange={(e) => updateExerciseInDay(currentDay, index, 'reps', parseInt(e.target.value) || 1)} style={{textAlign:'center',flex:1,width:'100%',background:'transparent',border:'none',color:'var(--white)',fontSize:'14px',fontWeight:600,padding:0,outline:'none'}} />
                            <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'reps', ex.reps + 1)} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderLeft:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>+</button>
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="label" style={{fontSize:'10px',marginBottom:'3px'}}>Descanso (s)</label>
                        <div style={{display:'flex',alignItems:'stretch',height:'34px',background:'var(--gray-900)',border:'1px solid var(--gray-700)',borderRadius:'var(--radius-sm)',overflow:'hidden'}}>
                          <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'rest_seconds', Math.max(0, ex.rest_seconds - 15))} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderRight:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>−</button>
                          <input type="number" min="0" step="15" value={ex.rest_seconds} onChange={(e) => updateExerciseInDay(currentDay, index, 'rest_seconds', parseInt(e.target.value) || 0)} style={{textAlign:'center',flex:1,width:'100%',background:'transparent',border:'none',color:'var(--white)',fontSize:'14px',fontWeight:600,padding:0,outline:'none'}} />
                          <button type="button" onClick={() => updateExerciseInDay(currentDay, index, 'rest_seconds', ex.rest_seconds + 15)} style={{width:'30px',height:'100%',background:'rgba(var(--gold-rgb), 0.08)',border:'none',borderLeft:'1px solid var(--gray-700)',cursor:'pointer',color:'var(--gold)',fontSize:'15px',fontWeight:'bold',display:'flex',alignItems:'center',justifyContent:'center',userSelect:'none',padding:0}}>+</button>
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
                    style={{height:'30px',padding:'4px 10px',fontSize:'12px',background:'var(--gray-900)'}}
                    placeholder="Notas opcionales (ej: al fallo, agarre...)"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div style={{display:'flex',justifyContent:'space-between',gap:'10px',marginTop:'16px'}}>
        <button onClick={goToList} className="btn btn-secondary" style={{padding:'9px 18px',fontSize:'13px'}}>Cancelar</button>
        <button onClick={handleSave} disabled={saving || !formData.name.trim()} className="btn" style={{padding:'9px 18px',fontSize:'13px'}}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {formData.id ? 'Guardar Cambios' : 'Crear Rutina'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          {view !== 'list' && (
            <button onClick={goToList} className="icon-btn" title="Volver a rutinas">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
        </div>
        <div className="app-header-actions">
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil"><User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} /><span>{(user?.full_name || user?.username || 'Atleta').split(' ')[0]}</span></button>
          <button onClick={onLogout} className="icon-btn danger"><LogOut className="w-5 h-5" /></button>
        </div>
      </header>
      <PullToRefresh onRefresh={loadData} disabled={view === 'create'}>
      <main className="main-container">
        {view === 'list' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <div>
              <p className="dash-eyebrow">PLANES DE ENTRENAMIENTO</p>
              <h1 className="dash-greeting" style={{ margin: 0, fontSize: 'clamp(22px, 4vw, 26px)' }}>Rutinas</h1>
            </div>
            <button
              type="button"
              onClick={goToCreate}
              className="btn btn-sm"
              style={{ borderRadius: '999px', padding: '8px 16px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus className="w-4 h-4" /> Nueva Rutina
            </button>
          </div>
        )}
        {loading ? <div className="loading"><Loader2 className="w-8 h-8 animate-spin" /></div> : <>{view === 'list' && renderListView()}{view === 'detail' && renderDetailView()}{view === 'create' && renderCreateView()}</>}
      </main>
      </PullToRefresh>

      {previewRoutine && (
        <div className="modal-overlay" onClick={() => setPreviewRoutine(null)}>
          <div className="modal" style={{maxWidth:720,width:'95vw',maxHeight:'85vh',overflow:'hidden',display:'flex',flexDirection:'column'}} onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="modal-header" style={{flexShrink:0}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'4px'}}>
                  <span style={{fontSize:'11px',color:'var(--gray-500)',display:'flex',alignItems:'center',gap:'4px'}}>
                    <User className="w-3 h-3" />@{previewRoutine.creator_username || '?'}
                  </span>
                  {previewRoutine.user_id === user?.id && (
                    <span style={{fontSize:'11px',color:'#4ade80',display:'flex',alignItems:'center',gap:'3px'}}>
                      <Globe className="w-3 h-3" />Tu rutina
                    </span>
                  )}
                </div>
                <h2 className="modal-title" style={{marginBottom:0}}>{previewRoutine.name}</h2>
                {previewRoutine.description && (
                  <p style={{fontSize:'13px',color:'var(--gray-400)',marginTop:'4px'}}>{previewRoutine.description}</p>
                )}
              </div>
              <button className="icon-btn" onClick={() => setPreviewRoutine(null)}><X className="w-5 h-5" /></button>
            </div>

            {/* Días */}
            <div style={{overflowY:'auto',flex:1,padding:'0 24px 24px'}}>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:'12px',marginTop:'16px'}}>
                {DAYS_OF_WEEK.map(day => {
                  const dayExs = previewRoutine.schedule?.[day.value] || []
                  const dayDesc = previewRoutine.day_descriptions?.[day.value]
                  if (dayExs.length === 0 && !dayDesc) return null
                  return (
                    <div key={day.value} style={{background:'var(--gray-900)',borderRadius:'var(--radius-sm)',padding:'14px',border:'1px solid var(--gray-800)'}}>
                      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'8px'}}>
                        <span style={{fontSize:'13px',fontWeight:700,color:'var(--white)'}}>{day.label}</span>
                        <span style={{fontSize:'11px',color:'var(--gray-500)'}}>{dayExs.length} ejercicios</span>
                      </div>
                      {dayDesc && <p style={{fontSize:'11px',color:'var(--gray-500)',marginBottom:'8px'}}>{dayDesc}</p>}
                      {dayExs.map((ex, i) => (
                        <div key={i} style={{padding:'8px',background:'var(--gray-800)',borderRadius:'4px',marginBottom:'6px'}}>
                          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'4px'}}>
                            <div style={{fontSize:'12px',fontWeight:500,color:'var(--white)'}}>{getExerciseName(ex.exercise_id)}</div>
                            <div style={{display:'flex',alignItems:'center',gap:'4px'}}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  const found = getExercise(ex.exercise_id) || {
                                    id: ex.exercise_id,
                                    name: getExerciseName(ex.exercise_id),
                                    muscle_group: getExerciseMuscleGroup(ex.exercise_id),
                                    description: ''
                                  }
                                  setDetailExercise(found)
                                }}
                                style={{
                                  background:'transparent',
                                  border:'none',
                                  color:'var(--gold)',
                                  cursor:'pointer',
                                  padding:'1px 3px',
                                  display:'inline-flex',
                                  alignItems:'center',
                                  justifyContent:'center'
                                }}
                                title="Información y técnica del ejercicio"
                              >
                                <Info className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(getExerciseName(ex.exercise_id) + ' ejercicio gym tecnica')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{display:'inline-flex',alignItems:'center',color:'#e57373',textDecoration:'none',padding:'1px 3px'}}
                                onClick={e => e.stopPropagation()}
                              >
                                <Video className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>
                          <div style={{fontSize:'11px',color:'var(--gray-500)',display:'flex',gap:'8px'}}>
                            {getExerciseDisplayMode(ex) === 'cardio' ? (
                              <span>{ex.duration_minutes || 30} min</span>
                            ) : getExerciseDisplayMode(ex) === 'time' ? (
                              <><span>{ex.sets}×{ex.work_seconds || ex.reps || 30}s</span><span>{ex.rest_seconds}s descanso</span></>
                            ) : (
                              <><span>{ex.sets}×{ex.reps}</span><span>{ex.rest_seconds}s descanso</span></>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Footer con acción */}
            <div style={{padding:'16px 24px',borderTop:'1px solid var(--gray-800)',flexShrink:0}}>
              {previewRoutine.user_id === user?.id ? (
                <p style={{textAlign:'center',fontSize:'13px',color:'var(--gray-500)',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>
                  <Globe className="w-4 h-4" style={{color:'#4ade80'}} />Esta es tu rutina pública
                </p>
              ) : hasUpdate(previewRoutine) ? (
                <button
                  onClick={() => handleSaveFromCommunity(previewRoutine)}
                  disabled={copying === previewRoutine.id}
                  className="btn"
                  style={{width:'100%',justifyContent:'center',background:'rgba(251,191,36,0.15)',borderColor:'var(--gold)',color:'var(--gold)'}}
                >
                  {copying === previewRoutine.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <ChevronRight className="w-5 h-5" />}
                  {copying === previewRoutine.id ? 'Actualizando...' : 'Actualización disponible — sincronizar'}
                </button>
              ) : savedCopiesMap[previewRoutine.id] ? (
                <p style={{textAlign:'center',fontSize:'13px',color:'var(--gray-500)',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>
                  <Save className="w-4 h-4" />Tu copia está al día
                </p>
              ) : (
                <button
                  onClick={() => handleSaveFromCommunity(previewRoutine)}
                  disabled={copying === previewRoutine.id}
                  className="btn"
                  style={{width:'100%',justifyContent:'center'}}
                >
                  {copying === previewRoutine.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  {copying === previewRoutine.id ? 'Guardando...' : 'Guardar rutina'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showQuickCreate && (
        <div className="modal-overlay" onClick={() => setShowQuickCreate(null)}>
          <div className="modal" style={{maxWidth:340}} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">NUEVO EJERCICIO</h2>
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
              {quickError && <p style={{fontSize:12,color:'var(--error)',margin:0}}>{quickError}</p>}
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
                <p style={{fontSize:'12px',color:'var(--gray-500)',marginTop:'4px'}}>Los ejercicios del día destino serán reemplazados</p>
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
                      padding:'12px 16px',borderRadius:'var(--radius-sm)',border:'1px solid var(--gray-700)',
                      background:'var(--gray-800)',cursor:'pointer',color:'var(--gray-200)',fontSize:'13px',fontWeight:500,
                      transition:'border-color 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--gold)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--gray-700)'}
                  >
                    <span>{day.label}</span>
                    {count > 0
                      ? <span style={{fontSize:'11px',color:'var(--gray-500)'}}>{count} ejercicio{count !== 1 ? 's' : ''} (se reemplazarán)</span>
                      : <span style={{fontSize:'11px',color:'var(--gray-600)'}}>Vacío</span>
                    }
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {pendingRoutineSwitch && (
        <div className="modal-overlay" onClick={() => setPendingRoutineSwitch(null)}>
          <div className="modal" style={{maxWidth:360}} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">CAMBIAR RUTINA</h2>
              <button className="icon-btn" onClick={() => setPendingRoutineSwitch(null)}><X className="w-5 h-5" /></button>
            </div>
            <p style={{fontSize:13,color:'var(--gray-300)',marginBottom:8}}>
              Vas a activar <strong style={{color:'var(--white)'}}>{routines.find(r => r.id === pendingRoutineSwitch)?.name}</strong> como rutina de esta semana.
            </p>
            <p style={{fontSize:13,color:'var(--gray-400)',marginBottom:20,lineHeight:1.6}}>
              Si ya completaste un entrenamiento hoy, ese registro <strong style={{color:'var(--white)'}}>se mantendrá en el historial</strong> tal como está, vinculado a la rutina anterior. Este cambio solo afecta a los próximos entrenamientos.
            </p>
            <div style={{display:'flex',gap:10}}>
              <button className="btn btn-secondary" style={{flex:1}} onClick={() => setPendingRoutineSwitch(null)}>Cancelar</button>
              <button className="btn" style={{flex:1}} onClick={confirmRoutineSwitch}>Confirmar cambio</button>
            </div>
          </div>
        </div>
      )}

      {detailExercise && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'var(--black)',
            overflowY: 'auto',
            padding: '16px 16px 40px',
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
