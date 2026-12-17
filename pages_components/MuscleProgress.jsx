'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { motion } from 'framer-motion'
import { SPRING_LIQUID } from '@/lib/motion'
import { workoutService, getWeekRange, formatDate, formatDuration } from '@/services/workouts'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import { MUSCLE_PARTS, MUSCLE_LABELS, getExerciseGuideInfo } from '@/data/exerciseGuideData'
import MuscleMap from '@/components/MuscleMap'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import { useHaptic } from '@/hooks/useHaptic'
import {
  Dumbbell,
  ArrowLeft,
  Calendar,
  Flame,
  Trophy,
  Activity,
  TrendingUp,
  Sparkles,
  Info,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sun,
  Moon,
  ChevronRight,
  ShieldCheck,
  Zap,
  BarChart2,
  RotateCcw
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line
} from 'recharts'

// ─── MAPEO ANATÓMICO A GRUPOS MUSCULARES ────────────────────────────────────
const MUSCLE_TO_GROUP_MAP = {
  [MUSCLE_PARTS.CHEST]: 'Pecho',
  [MUSCLE_PARTS.UPPER_CHEST]: 'Pecho',
  [MUSCLE_PARTS.FRONT_DELTS]: 'Hombros',
  [MUSCLE_PARTS.SIDE_DELTS]: 'Hombros',
  [MUSCLE_PARTS.REAR_DELTS]: 'Hombros',
  [MUSCLE_PARTS.LATS]: 'Espalda',
  [MUSCLE_PARTS.LOWER_BACK]: 'Espalda',
  [MUSCLE_PARTS.TRAPS]: 'Trapecio',
  [MUSCLE_PARTS.BICEPS]: 'Bíceps',
  [MUSCLE_PARTS.TRICEPS]: 'Tríceps',
  [MUSCLE_PARTS.FOREARMS]: 'Antebrazos',
  [MUSCLE_PARTS.ABS]: 'Abdominales',
  [MUSCLE_PARTS.OBLIQUES]: 'Abdominales',
  [MUSCLE_PARTS.QUADS]: 'Piernas',
  [MUSCLE_PARTS.HAMSTRINGS]: 'Piernas',
  [MUSCLE_PARTS.GLUTES]: 'Glúteos',
  [MUSCLE_PARTS.CALVES]: 'Gemelos',
}

// Grupos principales con información de soporte
const MUSCLE_DEFINITIONS = [
  { key: MUSCLE_PARTS.CHEST, label: 'Pecho (Pectoral)', group: 'Pecho', category: 'Tren Superior', optimalSets: '12–20' },
  { key: MUSCLE_PARTS.LATS, label: 'Espalda (Dorsales)', group: 'Espalda', category: 'Tren Superior', optimalSets: '14–22' },
  { key: MUSCLE_PARTS.QUADS, label: 'Cuádriceps', group: 'Piernas', category: 'Tren Inferior', optimalSets: '12–20' },
  { key: MUSCLE_PARTS.HAMSTRINGS, label: 'Isquiosurales / Femorales', group: 'Piernas', category: 'Tren Inferior', optimalSets: '10–16' },
  { key: MUSCLE_PARTS.FRONT_DELTS, label: 'Hombros (Deltoides)', group: 'Hombros', category: 'Tren Superior', optimalSets: '12–18' },
  { key: MUSCLE_PARTS.BICEPS, label: 'Bíceps', group: 'Bíceps', category: 'Brazos', optimalSets: '10–16' },
  { key: MUSCLE_PARTS.TRICEPS, label: 'Tríceps', group: 'Tríceps', category: 'Brazos', optimalSets: '10–16' },
  { key: MUSCLE_PARTS.GLUTES, label: 'Glúteos', group: 'Glúteos', category: 'Tren Inferior', optimalSets: '10–18' },
  { key: MUSCLE_PARTS.ABS, label: 'Abdominales / Core', group: 'Abdominales', category: 'Core', optimalSets: '8–16' },
  { key: MUSCLE_PARTS.CALVES, label: 'Gemelos / Pantorrillas', group: 'Gemelos', category: 'Tren Inferior', optimalSets: '8–16' },
  { key: MUSCLE_PARTS.TRAPS, label: 'Trapecio', group: 'Trapecio', category: 'Espalda Alta', optimalSets: '6–12' },
  { key: MUSCLE_PARTS.FOREARMS, label: 'Antebrazos', group: 'Antebrazos', category: 'Brazos', optimalSets: '6–12' },
]

export default function MuscleProgress({ navigateTo, previousPage, initialPeriod = 'all' }) {
  const { theme, toggleTheme } = useTheme()
  const { vibrateTap } = useHaptic()

  const [loading, setLoading] = useState(true)
  const [workouts, setWorkouts] = useState([])
  const [exercises, setExercises] = useState([])
  const [selectedPeriod, setSelectedPeriod] = useState(initialPeriod)
  const [selectedMuscleKey, setSelectedMuscleKey] = useState(MUSCLE_PARTS.CHEST)
  const [viewingExercise, setViewingExercise] = useState(null)

  // Retheme the shared floating bottom nav to match the Nike monochrome
  // screen while it's on screen (the nav lives outside this component's
  // tree, in app/page.jsx, so it can't inherit the .nrc-mono CSS vars).
  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  // iOS-style large title: "Mapa Muscular" starts big in the scrollable
  // content; past this threshold it's replaced by a small centered title
  // in the sticky top bar, same pattern as Dashboard/Perfil/Rutinas.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [workoutsSummary, exercisesData] = await Promise.all([
        workoutService.getAll().catch(() => []),
        exerciseService.getAll().catch(() => [])
      ])

      const summaryList = Array.isArray(workoutsSummary) ? workoutsSummary : []
      // Cargar detalles completos de los entrenamientos si no traen la propiedad exercises
      const detailedWorkouts = await Promise.all(
        summaryList.map(async (w) => {
          if (w && Array.isArray(w.exercises) && w.exercises.length > 0) return w
          try {
            const detail = await workoutService.getById(w.id)
            return detail || w
          } catch {
            return w
          }
        })
      )

      setWorkouts(detailedWorkouts || [])
      setExercises(Array.isArray(exercisesData) ? exercisesData : [])
    } catch (err) {
      console.error('Error cargando historial de entrenamientos:', err)
    } finally {
      setLoading(false)
    }
  }

  // Helper seguro para parsear fechas sin error en WebKit / Safari
  const parseValidDate = (dateVal) => {
    if (!dateVal) return null
    const d = new Date(dateVal)
    return isNaN(d.getTime()) ? null : d
  }

  // ─── FILTRADO POR PERÍODO ──────────────────────────────────────────────────
  const filteredWorkouts = useMemo(() => {
    if (!workouts || !Array.isArray(workouts)) return []
    const now = new Date()

    if (selectedPeriod === 'week') {
      const week = getWeekRange(now)
      return workouts.filter(w => {
        const d = parseValidDate(w?.date)
        if (!d) return false
        return d >= week.startDate && d <= week.endDate
      })
    }
    if (selectedPeriod === 'month') {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      return workouts.filter(w => {
        const d = parseValidDate(w?.date)
        if (!d) return false
        return d >= thirtyDaysAgo
      })
    }
    return workouts
  }, [workouts, selectedPeriod])

  // Función auxiliar para deducir las claves anatómicas de un ejercicio
  const getMuscleKeysForExercise = useCallback((exObj, we) => {
    const name = (exObj?.name || we?.exercise_name || we?.name || '').toLowerCase().trim()
    const mg = (exObj?.muscle_group || we?.muscle_group || '').toLowerCase().trim()

    // 1. Intentar obtener los músculos primarios del catálogo anatómico
    try {
      const guide = getExerciseGuideInfo(exObj || { name, muscle_group: mg })
      if (guide?.primaryMuscles && Array.isArray(guide.primaryMuscles) && guide.primaryMuscles.length > 0) {
        return guide.primaryMuscles
      }
    } catch {
      // Ignorar si no está en catálogo
    }

    // 2. Mapeo por grupo muscular del ejercicio
    const matched = []
    Object.entries(MUSCLE_TO_GROUP_MAP).forEach(([partKey, groupName]) => {
      const gn = groupName.toLowerCase()
      if (mg && (gn === mg || mg.includes(gn) || gn.includes(mg))) {
        matched.push(partKey)
      }
    })
    if (matched.length > 0) return matched

    // 3. Reconocimiento inteligente de términos en el nombre del ejercicio
    if (name.includes('banca') || name.includes('pecho') || name.includes('chest') || name.includes('push up') || name.includes('flexion') || name.includes('apertura') || name.includes('cruce') || name.includes('contractor') || name.includes('pec deck')) {
      return [MUSCLE_PARTS.CHEST]
    }
    if (name.includes('dominada') || name.includes('dorsal') || name.includes('remo') || name.includes('lat') || name.includes('espalda') || name.includes('jalon') || name.includes('pulldown')) {
      return [MUSCLE_PARTS.LATS]
    }
    if (name.includes('sentadilla') || name.includes('squat') || name.includes('prensa') || name.includes('cuad') || name.includes('extension de pierna') || name.includes('leg extension') || name.includes('zancada') || name.includes('lunge')) {
      return [MUSCLE_PARTS.QUADS]
    }
    if (name.includes('peso muerto') || name.includes('deadlift') || name.includes('femoral') || name.includes('curl femoral') || name.includes('leg curl') || name.includes('isquio')) {
      return [MUSCLE_PARTS.HAMSTRINGS]
    }
    if (name.includes('militar') || name.includes('hombro') || name.includes('lateral') || name.includes('press militar') || name.includes('pajaros') || name.includes('elevacion lateral') || name.includes('arnold') || name.includes('deltoides')) {
      return [MUSCLE_PARTS.FRONT_DELTS]
    }
    if (name.includes('biceps') || name.includes('bíceps') || name.includes('curl de') || name.includes('martillo') || name.includes('predicador') || name.includes('concentrado')) {
      return [MUSCLE_PARTS.BICEPS]
    }
    if (name.includes('triceps') || name.includes('tríceps') || name.includes('fondos') || name.includes('frances') || name.includes('polea triceps') || name.includes('copa') || name.includes('patada')) {
      return [MUSCLE_PARTS.TRICEPS]
    }
    if (name.includes('gluteo') || name.includes('glúteo') || name.includes('hip thrust') || name.includes('patada de gluteo') || name.includes('abductor')) {
      return [MUSCLE_PARTS.GLUTES]
    }
    if (name.includes('gemelo') || name.includes('pantorrilla') || name.includes('talones') || name.includes('soleo')) {
      return [MUSCLE_PARTS.CALVES]
    }
    if (name.includes('abs') || name.includes('abdominal') || name.includes('plank') || name.includes('plancha') || name.includes('crunch') || name.includes('rueda')) {
      return [MUSCLE_PARTS.ABS]
    }
    if (name.includes('trapecio') || name.includes('encogimiento') || name.includes('shrug')) {
      return [MUSCLE_PARTS.TRAPS]
    }
    if (name.includes('antebrazo') || name.includes('forearm') || name.includes('muñeca')) {
      return [MUSCLE_PARTS.FOREARMS]
    }

    return [MUSCLE_PARTS.CHEST]
  }, [])

  // ─── ANÁLISIS DE CADA GRUPO MUSCULAR ───────────────────────────────────────
  const muscleStatsMap = useMemo(() => {
    const stats = {}
    // Inicializar cada músculo
    MUSCLE_DEFINITIONS.forEach(m => {
      stats[m.key] = {
        key: m.key,
        label: m.label,
        group: m.group,
        category: m.category,
        optimalSets: m.optimalSets,
        totalSets: 0,
        totalVolumeKg: 0,
        sessionsCount: 0,
        sessionDates: [],
        lastTrainedDate: null,
        daysSinceLast: null,
        prRecord: null, // { exerciseName, maxWeight, reps }
        exercisesMap: {}, // { [exId]: { id, name, setsCount, maxWeight, totalVolume, latestDate, exerciseObj } }
        historyByDate: {} // { [dateStr]: { sets, volume } }
      }
    })

    const now = new Date();

    // 1. Recorrer TODO el historial para calcular última fecha y PR histórico
    const allWorkoutsList = Array.isArray(workouts) ? workouts : [];
    allWorkoutsList.forEach(w => {
      const wDate = parseValidDate(w?.date)
      if (Array.isArray(w?.exercises)) {
        w.exercises.forEach(we => {
          if (!we) return
          const exId = we.exercise_id || we.exercise?.id || we.id
          const exObj = we.exercise || (Array.isArray(exercises) ? exercises.find(e => e.id === exId) : null) || { id: exId, name: we.exercise_name || we.name || 'Ejercicio', muscle_group: we.muscle_group || '' }

          // Identificar claves de músculos asociadas
          const matchedKeys = getMuscleKeysForExercise(exObj, we)

          matchedKeys.forEach(mKey => {
            if (!stats[mKey]) return
            if (wDate && (!stats[mKey].lastTrainedDate || wDate > stats[mKey].lastTrainedDate)) {
              stats[mKey].lastTrainedDate = wDate
            }

            // Checar PR de peso
            if (Array.isArray(we.sets)) {
              we.sets.forEach(s => {
                if (!s) return
                const wt = parseFloat(s.weight) || 0
                const reps = parseInt(s.reps) || 0
                if (wt > 0 && (!stats[mKey].prRecord || wt > stats[mKey].prRecord.maxWeight)) {
                  stats[mKey].prRecord = {
                    exerciseName: exObj?.name || 'Ejercicio',
                    maxWeight: wt,
                    reps: reps,
                    date: w.date
                  }
                }
              })
            }
          })
        })
      }
    });

    // Calcular días desde último entreno
    Object.values(stats).forEach(s => {
      if (s.lastTrainedDate) {
        const diffMs = now - s.lastTrainedDate
        s.daysSinceLast = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
      }
    });

    // 2. Recorrer los entrenamientos del período seleccionado para métricas actuales
    const periodWorkoutsList = Array.isArray(filteredWorkouts) ? filteredWorkouts : [];
    periodWorkoutsList.forEach(w => {
      const wDate = parseValidDate(w?.date)
      const wDateStr = wDate ? wDate.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : 'Fecha'
      const touchedInThisSession = new Set()

      if (Array.isArray(w?.exercises)) {
        w.exercises.forEach(we => {
          if (!we) return
          const exId = we.exercise_id || we.exercise?.id || we.id
          const exObj = we.exercise || (Array.isArray(exercises) ? exercises.find(e => e.id === exId) : null) || { id: exId, name: we.exercise_name || we.name || 'Ejercicio', muscle_group: we.muscle_group || '' }

          const matchedKeys = getMuscleKeysForExercise(exObj, we)

          let exSetsCount = 0
          let exMaxWeight = 0
          let exVolume = 0

          if (Array.isArray(we.sets)) {
            we.sets.forEach(s => {
              if (s && s.completed !== false) {
                exSetsCount++
                const wt = parseFloat(s.weight) || 0
                const reps = parseInt(s.reps) || 0
                if (wt > exMaxWeight) exMaxWeight = wt
                if (wt > 0 && reps > 0) exVolume += wt * reps
              }
            })
          }

          matchedKeys.forEach(mKey => {
            if (!stats[mKey]) return
            touchedInThisSession.add(mKey)
            stats[mKey].totalSets += exSetsCount
            stats[mKey].totalVolumeKg += exVolume

            // Acumular ejercicio
            if (exId) {
              if (!stats[mKey].exercisesMap[exId]) {
                stats[mKey].exercisesMap[exId] = {
                  id: exId,
                  name: exObj?.name || 'Ejercicio',
                  setsCount: 0,
                  maxWeight: 0,
                  totalVolume: 0,
                  latestDate: w.date,
                  exerciseObj: exObj
                }
              }
              const exEntry = stats[mKey].exercisesMap[exId]
              exEntry.setsCount += exSetsCount
              exEntry.totalVolume += exVolume
              if (exMaxWeight > exEntry.maxWeight) exEntry.maxWeight = exMaxWeight

              const prevDate = parseValidDate(exEntry.latestDate)
              if (wDate && (!prevDate || wDate > prevDate)) {
                exEntry.latestDate = w.date
              }
            }

            // Acumular historia para gráfica
            if (!stats[mKey].historyByDate[wDateStr]) {
              stats[mKey].historyByDate[wDateStr] = { date: wDateStr, sets: 0, volume: 0 }
            }
            stats[mKey].historyByDate[wDateStr].sets += exSetsCount
            stats[mKey].historyByDate[wDateStr].volume += exVolume
          })
        })
      }

      touchedInThisSession.forEach(mKey => {
        if (stats[mKey]) stats[mKey].sessionsCount++
      })
    });

    return stats
  }, [workouts, filteredWorkouts, exercises, getMuscleKeysForExercise])

  // Auto-seleccionar el grupo muscular que tenga entrenamientos registrados si el actual tiene 0
  useEffect(() => {
    const statsList = Object.values(muscleStatsMap)
    const currentHasSets = (muscleStatsMap[selectedMuscleKey]?.totalSets || 0) > 0
    if (!currentHasSets) {
      const topActive = [...statsList].sort((a, b) => b.totalSets - a.totalSets)[0]
      if (topActive && topActive.totalSets > 0) {
        setSelectedMuscleKey(topActive.key)
      }
    }
  }, [muscleStatsMap, selectedMuscleKey])

  // Heatmap data para el SVG de MuscleMap
  const heatmapData = useMemo(() => {
    const map = {}
    Object.entries(muscleStatsMap).forEach(([key, st]) => {
      map[key] = { sets: st.totalSets, volume: st.totalVolumeKg }
    })
    return map
  }, [muscleStatsMap])

  // Músculo actualmente seleccionado
  const currentMuscle = muscleStatsMap[selectedMuscleKey] || muscleStatsMap[MUSCLE_PARTS.CHEST]

  // Lista de ejercicios del músculo seleccionado ordenados por series
  const currentExercisesList = useMemo(() => {
    if (!currentMuscle) return []
    return Object.values(currentMuscle.exercisesMap || {}).sort((a, b) => b.setsCount - a.setsCount)
  }, [currentMuscle])

  // Datos para la gráfica de evolución del músculo seleccionado
  const currentChartData = useMemo(() => {
    if (!currentMuscle || !currentMuscle.historyByDate) return []
    return Object.values(currentMuscle.historyByDate)
  }, [currentMuscle])

  // Totales globales del período
  const totalVolumeAll = useMemo(() => {
    return Object.values(muscleStatsMap).reduce((acc, curr) => acc + curr.totalVolumeKg, 0)
  }, [muscleStatsMap])

  const totalSetsAll = useMemo(() => {
    return Object.values(muscleStatsMap).reduce((acc, curr) => acc + curr.totalSets, 0)
  }, [muscleStatsMap])

  const handleSelectMuscle = (key) => {
    vibrateTap()
    // Si la clave recibida es una subparte (ej. upper_chest -> chest), ajustamos a una válida
    const validDef = MUSCLE_DEFINITIONS.find(m => m.key === key)
    if (validDef) {
      setSelectedMuscleKey(key)
    } else {
      // Buscar grupo equivalente
      const groupName = MUSCLE_TO_GROUP_MAP[key]
      const fallbackDef = MUSCLE_DEFINITIONS.find(m => m.group === groupName)
      if (fallbackDef) setSelectedMuscleKey(fallbackDef.key)
    }
  }

  // Estado de recuperación inteligente
  const getRecoveryBadge = (daysSinceLast) => {
    if (daysSinceLast === null || daysSinceLast === undefined) {
      return { label: 'Listo para entrenar', color: 'var(--green)', bg: 'rgba(39, 174, 96, 0.15)', border: 'rgba(39, 174, 96, 0.3)' }
    }
    if (daysSinceLast === 0) {
      return { label: 'Entrenado Hoy · Recuperando', color: '#ffb74d', bg: 'rgba(255, 183, 77, 0.15)', border: 'rgba(255, 183, 77, 0.3)' }
    }
    if (daysSinceLast === 1) {
      return { label: 'Entrenado Ayer · En recuperación', color: '#ffb74d', bg: 'rgba(255, 183, 77, 0.15)', border: 'rgba(255, 183, 77, 0.3)' }
    }
    if (daysSinceLast === 2) {
      return { label: 'Recuperación óptima', color: 'var(--gold)', bg: 'rgba(var(--gold-rgb), 0.15)', border: 'rgba(var(--gold-rgb), 0.3)' }
    }
    return { label: `Listo · Hace ${daysSinceLast} días`, color: 'var(--green)', bg: 'rgba(39, 174, 96, 0.15)', border: 'rgba(39, 174, 96, 0.3)' }
  }

  const recovery = getRecoveryBadge(currentMuscle?.daysSinceLast)

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div
        className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}
      >
        <button onClick={() => navigateTo(previousPage || 'dashboard')} className="nrc-icon-btn" title="Volver">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="nrc-sticky-title">Mapa Muscular</span>
        <div className="nrc-top-bar-actions">
          <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Mapa Muscular</h1>
            <p className="nrc-page-subtitle">Activación, volumen y récords por grupo muscular</p>
          </div>
        </div>
      </div>

      <PullToRefresh onRefresh={loadData}>
        <main className="main-container">
          {loading ? (
            <div className="loading" style={{ padding: '48px 0' }}>
              <RotateCcw className="w-6 h-6 animate-spin" />
            </div>
          ) : (
          <div className="bento-stack">
          {/* Selector de Período (Pill Segmented Liquid Glass como Rutinas/Nutrición) */}
          <div className="pill-segmented" style={{ marginBottom: 0 }}>
            {[
              { id: 'week', label: '7 días' },
              { id: 'month', label: '30 días' },
              { id: 'all', label: 'Histórico' },
            ].map(p => {
              const isActive = selectedPeriod === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { vibrateTap(); setSelectedPeriod(p.id) }}
                  className={`pill-segmented-btn has-liquid-pill${isActive ? ' active' : ''}`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="muscle-period-pill"
                      className="liquid-active-pill-accent"
                      transition={SPRING_LIQUID}
                      aria-hidden="true"
                    />
                  )}
                  <span>{p.label}</span>
                </button>
              )
            })}
          </div>

          {/* Resumen Global del Período */}
          <div className="bento-kpi-grid">
            <div className="bento-kpi-tile">
              <div className="bento-kpi-top">
                <span>Volumen</span>
                <Flame size={13} />
              </div>
              <div className="bento-kpi-val" style={{ fontSize: '19px' }}>
                {totalVolumeAll.toLocaleString('es-ES')} <span style={{ fontSize: '11.5px', color: 'var(--gray-400)', fontWeight: 500 }}>kg</span>
              </div>
            </div>

            <div className="bento-kpi-tile">
              <div className="bento-kpi-top">
                <span>Series</span>
                <Activity size={13} />
              </div>
              <div className="bento-kpi-val" style={{ fontSize: '19px' }}>
                {totalSetsAll} <span style={{ fontSize: '11.5px', color: 'var(--gray-400)', fontWeight: 500 }}>series</span>
              </div>
            </div>

            <div className="bento-kpi-tile">
              <div className="bento-kpi-top">
                <span>Sesiones</span>
                <Calendar size={13} />
              </div>
              <div className="bento-kpi-val" style={{ fontSize: '19px' }}>
                {filteredWorkouts.length}
              </div>
            </div>

            <div className="bento-kpi-tile">
              <div className="bento-kpi-top">
                <span>Destacado</span>
                <Trophy size={13} />
              </div>
              <div className="bento-kpi-val" style={{ fontSize: '15px', color: 'var(--gold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {(() => {
                  const sorted = Object.values(muscleStatsMap).sort((a, b) => b.totalSets - a.totalSets)
                  return sorted[0]?.totalSets > 0 ? sorted[0].group : 'En progreso'
                })()}
              </div>
            </div>
          </div>

          {/* Selector de Chips Musculares Horizontales */}
          <div style={{
            display: 'flex',
            gap: '8px',
            overflowX: 'auto',
            paddingBottom: '2px',
            scrollbarWidth: 'none',
            WebkitOverflowScrolling: 'touch'
          }}>
            {MUSCLE_DEFINITIONS.map(m => {
              const isSelected = selectedMuscleKey === m.key
              const muscleData = muscleStatsMap[m.key]
              const hasWork = (muscleData?.totalSets || 0) > 0
              return (
                <button
                  key={m.key}
                  onClick={() => handleSelectMuscle(m.key)}
                  style={{
                    flexShrink: 0,
                    padding: '8px 14px',
                    borderRadius: '999px',
                    border: isSelected ? '1px solid var(--gold)' : '1px solid var(--glass-border)',
                    background: isSelected ? 'var(--gold)' : 'var(--glass-bg)',
                    color: isSelected ? 'var(--btn-text)' : hasWork ? 'var(--white)' : 'var(--gray-400)',
                    fontSize: '12.5px',
                    fontWeight: isSelected ? 600 : 500,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: isSelected ? 'none' : 'var(--glass-shadow)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span>{m.group}</span>
                  {hasWork && (
                    <span style={{
                      fontSize: '10px',
                      padding: '1px 6px',
                      borderRadius: '10px',
                      background: isSelected ? 'rgba(0,0,0,0.25)' : 'rgba(var(--gold-rgb), 0.2)',
                      color: isSelected ? 'var(--btn-text)' : 'var(--gold)',
                      fontWeight: 700
                    }}>
                      {muscleData.totalSets}s
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Mapa Anatómico 3D & Selector Visual en card Liquid Glass */}
          <div className="dash-section">
            <MuscleMap
              selectedMuscle={selectedMuscleKey}
              onSelectMuscle={handleSelectMuscle}
              heatmapData={heatmapData}
              showLegend={true}
              showTooltip={true}
            />
          </div>

          {/* ─── DETALLE DEL MÚSCULO SELECCIONADO ───────────────────────── */}
          {currentMuscle && (
            <div className="dash-section">
              {/* Encabezado del Músculo */}
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
                paddingBottom: '14px',
                borderBottom: '1px solid var(--card-border)',
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.5px', color: 'var(--gold)', textTransform: 'uppercase' }}>
                      {currentMuscle.category}
                    </span>
                  </div>
                  <h2 style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '20px',
                    fontWeight: 700,
                    letterSpacing: '-0.3px',
                    color: 'var(--white)',
                    lineHeight: 1.15,
                    margin: 0
                  }}>
                    {currentMuscle.label}
                  </h2>
                </div>

                {/* Badge de recuperación */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: recovery.bg,
                  border: `1px solid ${recovery.border}`,
                  color: recovery.color,
                  fontSize: '11px',
                  fontWeight: 700
                }}>
                  <ShieldCheck size={13} />
                  <span>{recovery.label}</span>
                </div>
              </div>

              {/* Grid de 4 Estadísticas del Músculo */}
              <div className="bento-kpi-grid" style={{ marginTop: '16px', marginBottom: '20px' }}>
                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top"><span>Series</span></div>
                  <div className="bento-kpi-val" style={{ fontSize: '19px', color: currentMuscle.totalSets > 0 ? 'var(--gold)' : 'var(--gray-500)' }}>
                    {currentMuscle.totalSets}
                  </div>
                  <div className="bento-kpi-foot">Óptimo: {currentMuscle.optimalSets} sem.</div>
                </div>

                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top"><span>Volumen</span></div>
                  <div className="bento-kpi-val" style={{ fontSize: '19px' }}>
                    {currentMuscle.totalVolumeKg.toLocaleString('es-ES')} <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 500 }}>kg</span>
                  </div>
                  <div className="bento-kpi-foot">{currentMuscle.sessionsCount} sesiones</div>
                </div>

                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top"><span>Récord (PR)</span></div>
                  <div className="bento-kpi-val" style={{ fontSize: '17px', color: 'var(--gold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {currentMuscle.prRecord ? `${currentMuscle.prRecord.maxWeight} kg` : '—'}
                  </div>
                  <div className="bento-kpi-foot" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {currentMuscle.prRecord ? currentMuscle.prRecord.exerciseName : 'Sin registrar'}
                  </div>
                </div>

                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top"><span>Último entreno</span></div>
                  <div className="bento-kpi-val" style={{ fontSize: '15px' }}>
                    {currentMuscle.lastTrainedDate && currentMuscle.lastTrainedDate instanceof Date && !isNaN(currentMuscle.lastTrainedDate.getTime())
                      ? formatDate(currentMuscle.lastTrainedDate.toISOString())
                      : 'Sin registro'}
                  </div>
                  <div className="bento-kpi-foot">
                    {currentMuscle.daysSinceLast !== null && currentMuscle.daysSinceLast !== undefined
                      ? `Hace ${currentMuscle.daysSinceLast} días`
                      : 'No entrenado aún'}
                  </div>
                </div>
              </div>

              {/* Gráfica de Progreso / Frecuencia */}
              {currentChartData.length > 0 && (
                <div style={{ marginBottom: '20px', padding: '12px 0', borderBottom: '1px solid var(--card-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--white)', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <BarChart2 size={14} color="var(--gold)" />
                      VOLUMEN POR SESIÓN (KG)
                    </div>
                  </div>
                  <div style={{ width: '100%', height: '180px', minWidth: 0 }}>
                    <ResponsiveContainer width="100%" height={180} minWidth={0}>
                      <BarChart data={currentChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" />
                        <XAxis dataKey="date" stroke="var(--gray-500)" fontSize={11} tickLine={false} />
                        <YAxis stroke="var(--gray-500)" fontSize={11} tickLine={false} />
                        <Tooltip
                          contentStyle={{ background: 'var(--gray-900)', border: '1px solid var(--gray-700)', borderRadius: '8px', fontSize: '12px' }}
                          formatter={(value) => [`${value.toLocaleString('es-ES')} kg`, 'Volumen']}
                        />
                        <Bar dataKey="volume" fill="var(--gold)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Lista de Ejercicios Realizados para este Músculo */}
              <div>
                <div style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: 'var(--white)',
                  letterSpacing: '0.8px',
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <span>EJERCICIOS REALIZADOS ({currentExercisesList.length})</span>
                  {currentExercisesList.length > 0 && (
                    <span style={{ fontSize: '11px', color: 'var(--gray-400)', fontWeight: 500 }}>
                      Toca un ejercicio para ver guía técnica
                    </span>
                  )}
                </div>

                {currentExercisesList.length === 0 ? (
                  <div style={{
                    padding: '24px 16px',
                    textAlign: 'center',
                    background: 'var(--gray-800)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px dashed var(--card-border)',
                    color: 'var(--gray-400)',
                    fontSize: '13px'
                  }}>
                    <Dumbbell size={24} style={{ color: 'var(--gray-600)', margin: '0 auto 8px', display: 'block' }} />
                    No has registrado ejercicios para <strong>{currentMuscle.group}</strong> en este período.
                    <div style={{ marginTop: '8px' }}>
                      <button
                        onClick={() => navigateTo('workouts')}
                        className="btn btn-secondary"
                        style={{ padding: '8px 16px', fontSize: '12px', fontWeight: 600, letterSpacing: '-0.2px' }}
                      >
                        Iniciar un entrenamiento
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {currentExercisesList.map(item => (
                      <div
                        key={item.id}
                        onClick={() => setViewingExercise(item.exerciseObj || { id: item.id, name: item.name, muscle_group: currentMuscle.group })}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                          background: 'var(--gray-800)',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--card-border)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: 'rgba(var(--gold-rgb), 0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--gold)',
                            flexShrink: 0
                          }}>
                            <Dumbbell size={16} />
                          </div>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--white)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {item.name}
                              <Info size={12} style={{ color: 'var(--gold)', opacity: 0.7 }} />
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '2px' }}>
                              {item.setsCount} series · {item.totalVolume.toLocaleString('es-ES')} kg volumen
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--gold)' }}>
                              {item.maxWeight > 0 ? `${item.maxWeight} kg` : '—'}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-500)', textTransform: 'uppercase' }}>
                              Peso Máx
                            </div>
                          </div>
                          <ChevronRight size={16} color="var(--gray-500)" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Botón FitCoach IA para este Músculo */}
              <div style={{
                marginTop: '20px',
                paddingTop: '16px',
                borderTop: '1px solid var(--card-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} color="var(--gold)" />
                  <span style={{ fontSize: '12px', color: 'var(--gray-300)' }}>
                    ¿Quieres optimizar tu entrenamiento de <strong>{currentMuscle.group}</strong>?
                  </span>
                </div>
                <button
                  onClick={() => navigateTo('coach')}
                  className="btn"
                  style={{ padding: '8px 16px', fontSize: '12px', fontWeight: 600, letterSpacing: '-0.2px' }}
                >
                  Consultar a FitCoach IA
                </button>
              </div>
            </div>
          )}

          {/* Modal de Detalle de Ejercicio si se pulsa uno */}
          {viewingExercise && (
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
                  exercise={viewingExercise}
                  onClose={() => setViewingExercise(null)}
                  onAskCoach={() => {
                    setViewingExercise(null)
                    navigateTo('coach')
                  }}
                />
              </div>
            </div>
          )}
          </div>
          )}
        </main>
      </PullToRefresh>
    </div>
  )
}
