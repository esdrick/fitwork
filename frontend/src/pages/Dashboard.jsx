import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { exerciseService } from '../services/exercises'
import { routineService, DAYS_OF_WEEK } from '../services/routines'
import { workoutService, getWeekRange, formatDate, formatDuration } from '../services/workouts'
import { 
  Dumbbell, 
  User, 
  LogOut, 
  Loader2, 
  List, 
  Calendar, 
  Trophy, 
  Target,
  Flame,
  Clock,
  TrendingUp,
  Play,
  ChevronRight,
  Activity,
  Award,
  BarChart3,
  Medal,
  ArrowUpRight,
  Apple,
  CheckCircle2
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { useTheme } from '../context/ThemeContext'
import { Sun, Moon } from 'lucide-react'
import PullToRefresh from '../components/PullToRefresh'


export default function Dashboard({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const [exercises, setExercises] = useState([])
  const [routines, setRoutines] = useState([])
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Rutina activa (semana actual)
  const [activeRoutineId, setActiveRoutineId] = useState(() => {
    const stored = localStorage.getItem('activeRoutineId')
    return stored ? parseInt(stored) : null
  })

  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
    }
  }, [user?.active_routine_id])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [exercisesData, routinesData, workoutsData] = await Promise.all([
        exerciseService.getAll(),
        routineService.getAll(),
        workoutService.getAll()
      ])
      
      setExercises(exercisesData)
      
      // Parsear rutinas
      const parsedRoutines = routinesData.map(r => {
        try {
          const schedule = JSON.parse(r.description)
          if (schedule && schedule.schedule) {
            return { ...r, schedule: schedule.schedule, description: schedule.description || '' }
          }
        } catch (e) {}
        return { ...r, schedule: {} }
      })
      setRoutines(parsedRoutines)
      
      setWorkouts(workoutsData)
    } catch (err) {
      setError('Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }

  const getDayOfWeek = (date) => {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    return days[date.getDay()]
  }

  const getDayLabel = (dayValue) => {
    const day = DAYS_OF_WEEK.find(d => d.value === dayValue)
    return day?.label || dayValue
  }

  const getExerciseName = (exerciseId) => {
    const ex = exercises.find(e => e.id === parseInt(exerciseId))
    return ex?.name || 'Ejercicio'
  }

  // Calcular stats
  const getStats = () => {
    if (!workouts || !Array.isArray(workouts)) {
      return { totalWorkouts: 0, totalSets: 0, totalDuration: 0 }
    }
    
    const totalWorkouts = workouts.length
    const totalSets = workouts.reduce((acc, w) => acc + (w.total_sets || 0), 0)
    const totalDuration = workouts.reduce((acc, w) => acc + (w.duration_minutes || 0), 0)
    
    return { totalWorkouts, totalSets, totalDuration }
  }

  // Obtener rutina de hoy (solo si esta activa)
  const getTodayRoutine = () => {
    if (!activeRoutineId) return null
    const today = getDayOfWeek(new Date())
    const activeRoutine = routines.find(r => r.id === parseInt(activeRoutineId))
    if (!activeRoutine) return null
    
    // Verificar si tiene ejercicios para hoy
    const dayExercises = activeRoutine.schedule?.[today] || []
    if (dayExercises.length === 0) return null
    
    return activeRoutine
  }

  // Obtener ultimo entrenamiento
  const getLastWorkout = () => {
    if (!workouts || workouts.length === 0) return null
    return workouts[0]
  }

  // Generar calendario semanal
  const getWeekCalendar = () => {
    const today = new Date()
    const currentDay = today.getDay()
    const week = []
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(today)
      const diff = i - currentDay
      date.setDate(today.getDate() + diff)
      
      const dayKey = getDayOfWeek(date)
      const hasWorkout = workouts.some(w => {
        const workoutDate = new Date(w.date)
        return workoutDate.toDateString() === date.toDateString()
      })
      
      const hasRoutine = routines.some(r => {
        const dayExercises = r.schedule?.[dayKey] || []
        return dayExercises.length > 0
      })
      
      week.push({
        date,
        dayKey,
        label: getDayLabel(dayKey),
        isToday: i === currentDay,
        hasWorkout,
        hasRoutine
      })
    }
    
    return week
  }

  // Datos para grafico: Evolucion de peso por ejercicio
  const getExerciseProgressData = (exerciseId) => {
    if (!workouts || !Array.isArray(workouts)) return []
    
    const data = []
    const sortedWorkouts = [...workouts].sort((a, b) => new Date(a.date) - new Date(b.date))
    
    sortedWorkouts.forEach(workout => {
      const exerciseData = workout.exercises?.find(ex => 
        ex.exercise_id === exerciseId || ex.exercise?.id === exerciseId
      )
      
      if (exerciseData?.sets?.length > 0) {
        const maxWeight = Math.max(...exerciseData.sets.map(s => parseFloat(s.weight) || 0))
        if (maxWeight > 0) {
          data.push({
            date: formatDate(workout.date),
            weight: maxWeight,
            rawDate: workout.date
          })
        }
      }
    })
    
    return data
  }

  // Datos para grafico: Volumen semanal
  const getWeeklyVolumeData = () => {
    if (!workouts || !Array.isArray(workouts)) return []
    
    const volumeByWeek = {}
    
    workouts.forEach(workout => {
      const date = new Date(workout.date)
      const weekKey = getWeekRange(date)
      const weekLabel = `${weekKey.start} - ${weekKey.end}`
      
      let volume = 0
      workout.exercises?.forEach(ex => {
        ex.sets?.forEach(set => {
          const weight = parseFloat(set.weight) || 0
          const reps = parseInt(set.reps) || 0
          volume += weight * reps
        })
      })
      
      if (!volumeByWeek[weekLabel]) {
        volumeByWeek[weekLabel] = { week: weekLabel, volume: 0 }
      }
      volumeByWeek[weekLabel].volume += volume
    })
    
    return Object.values(volumeByWeek).slice(-6)
  }

  // Records Personales (PRs) por ejercicio
  const getPersonalRecords = () => {
    if (!workouts || !Array.isArray(workouts)) return []
    
    const records = {}
    
    workouts.forEach(workout => {
      workout.exercises?.forEach(ex => {
        const exerciseId = ex.exercise_id || ex.exercise?.id
        const exerciseName = ex.exercise?.name || getExerciseName(exerciseId)
        
        if (!records[exerciseId]) {
          records[exerciseId] = {
            exerciseId,
            exerciseName,
            maxWeight: 0,
            maxReps: 0,
            date: null
          }
        }
        
        ex.sets?.forEach(set => {
          const weight = parseFloat(set.weight) || 0
          if (weight > records[exerciseId].maxWeight) {
            records[exerciseId].maxWeight = weight
            records[exerciseId].date = workout.date
          }
        })
      })
    })
    
    return Object.values(records)
      .filter(r => r.maxWeight > 0)
      .sort((a, b) => b.maxWeight - a.maxWeight)
  }

  const { theme, toggleTheme } = useTheme()
  const stats = getStats()
  const lastWorkout = getLastWorkout()
  const weekCalendar = getWeekCalendar()
  const todayWorkout = workouts.find(w => new Date(w.date).toDateString() === new Date().toDateString())

  // Determine which routine to display for today — priority: completed > in-progress > active
  const completedRoutine = todayWorkout ? routines.find(r => r.id === todayWorkout.routine_id) : null
  const inProgressRoutineId = (() => {
    try { const raw = localStorage.getItem('workoutInProgress'); return raw ? JSON.parse(raw).routineId : null } catch { return null }
  })()
  const inProgressRoutine = inProgressRoutineId ? routines.find(r => r.id === inProgressRoutineId) : null
  const todayRoutine = getTodayRoutine()
  const displayRoutine = completedRoutine || inProgressRoutine || todayRoutine
  const todayDisplayState = completedRoutine ? 'completed' : inProgressRoutine ? 'inprogress' : todayRoutine ? 'upcoming' : null

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="app-header-brand">
          <Dumbbell className="w-8 h-8" style={{ color: 'var(--gold)' }} />
          <span className="app-logo-text">FITWORK</span>
        </div>
        
        <div className="app-header-actions">
          <button onClick={() => navigateTo('workouts')} className="icon-btn hide-mobile" title="Entrenamientos">
            <Trophy className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('routines')} className="icon-btn hide-mobile" title="Rutinas">
            <Calendar className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('exercises')} className="icon-btn hide-mobile" title="Ejercicios">
            <List className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('nutrition')} className="icon-btn hide-mobile" title="Nutricion">
            <Apple className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer', border: 'none' }} title="Mi perfil">
            <User className="w-4 h-4" />
            <span className="hidden sm:inline">{user?.username}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesion">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <PullToRefresh onRefresh={loadData}>
      <main className="main-container">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="page-title">
            HOLA, {user?.full_name?.toUpperCase() || user?.username?.toUpperCase()}
          </h1>
          <p className="page-subtitle">
            {todayWorkout ? '¡Buen trabajo hoy!' : 'Listo para entrenar hoy?'}
          </p>
        </div>

        {loading ? (
          <div className="loading">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : error ? (
          <div className="error">{error}</div>
        ) : (
          <div className="space-y-6">
            
            {/* Enlaces principales */}
            <div className="grid-4">
              <button onClick={() => navigateTo('workouts')} className="btn btn-full">
                <div className="btn-content">
                  <div className="btn-icon">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="btn-title">ENTRENAR</div>
                    <p className="btn-sub">Inicia tu sesion de hoy</p>
                  </div>
                </div>
                <ChevronRight className="btn-arrow w-6 h-6" />
              </button>

              <button onClick={() => navigateTo('routines')} className="btn btn-full">
                <div className="btn-content">
                  <div className="btn-icon">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="btn-title">RUTINAS</div>
                    <p className="btn-sub">Gestiona tus planes</p>
                  </div>
                </div>
                <ChevronRight className="btn-arrow w-6 h-6" />
              </button>

              <button onClick={() => navigateTo('exercises')} className="btn btn-full">
                <div className="btn-content">
                  <div className="btn-icon">
                    <Dumbbell className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="btn-title">EJERCICIOS</div>
                    <p className="btn-sub">{exercises.length} disponibles</p>
                  </div>
                </div>
                <ChevronRight className="btn-arrow w-6 h-6" />
              </button>

              <button onClick={() => navigateTo('nutrition')} className="btn btn-full">
                <div className="btn-content">
                  <div className="btn-icon">
                    <Apple className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="btn-title">NUTRICION</div>
                    <p className="btn-sub">Objetivos diarios</p>
                  </div>
                </div>
                <ChevronRight className="btn-arrow w-6 h-6" />
              </button>
            </div>

            {/* Stats Cards */}
            <div className="grid-4">
              <div className="stat-card">
                <div className="stat-icon">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <p className="stat-value">{stats.totalWorkouts}</p>
                  <p className="stat-label">Entrenamientos</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <p className="stat-value">{stats.totalSets}</p>
                  <p className="stat-label">Series</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <p className="stat-value">{formatDuration(stats.totalDuration)}</p>
                  <p className="stat-label">Tiempo total</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <div>
                  <p className="stat-value">{routines.length}</p>
                  <p className="stat-label">Rutinas</p>
                </div>
              </div>
            </div>

            <div className="grid-2">
              {/* Rutina de hoy */}
              <div className="card">
                <div className="card-title">
                  <Target className="w-5 h-5" />
                  RUTINA DE HOY
                </div>
                
                {displayRoutine ? (
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', letterSpacing: '1px', color: 'var(--white)', marginBottom: '4px' }}>
                      {displayRoutine.name}
                    </h3>
                    <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '16px' }}>
                      {displayRoutine.description || 'Sin descripcion'}
                    </p>

                    {/* Lista de ejercicios del día */}
                    {(() => {
                      const dayExs = displayRoutine.schedule?.[getDayOfWeek(new Date())] || []
                      const visible = dayExs.slice(0, 4)
                      const remaining = dayExs.length - visible.length
                      return (
                        <div style={{ marginBottom: '16px' }}>
                          {visible.map((ex, idx) => (
                            <div key={idx} className="list-item">
                              <span className="list-item-name">{getExerciseName(ex.exercise_id)}</span>
                              <span className="list-item-meta">{ex.sets}×{ex.reps}</span>
                            </div>
                          ))}
                          {remaining > 0 && (
                            <div style={{ paddingTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '12px', color: 'var(--gray-500)', background: 'var(--gray-800)', border: '1px solid var(--gray-700)', borderRadius: '20px', padding: '3px 10px' }}>
                                +{remaining} más
                              </span>
                              <span style={{ fontSize: '12px', color: 'var(--gray-600)' }}>· {dayExs.length} ejercicios en total</span>
                            </div>
                          )}
                        </div>
                      )
                    })()}

                    {todayDisplayState === 'completed' ? (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(39,174,96,0.1)', border: '1px solid rgba(39,174,96,0.3)', borderRadius: 'var(--radius-sm)', padding: '14px', marginBottom: '12px' }}>
                          <CheckCircle2 style={{ color: 'var(--green)', width: '28px', height: '28px', flexShrink: 0 }} />
                          <div>
                            <p style={{ fontFamily: 'var(--font-display)', fontSize: '16px', letterSpacing: '1px', color: 'var(--green)', lineHeight: 1 }}>COMPLETADO</p>
                            <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>
                              {todayWorkout.total_sets || 0} series · {formatDuration(todayWorkout.duration_minutes)}
                            </p>
                          </div>
                        </div>
                        <button onClick={() => navigateTo('workouts')} className="btn btn-secondary btn-full">
                          <ArrowUpRight className="w-5 h-5" />
                          Ver detalle
                        </button>
                      </div>
                    ) : todayDisplayState === 'inprogress' ? (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(200,169,110,0.1)', border: '1px solid rgba(200,169,110,0.3)', borderRadius: 'var(--radius-sm)', padding: '14px', marginBottom: '12px' }}>
                          <Play style={{ color: 'var(--gold)', width: '24px', height: '24px', flexShrink: 0 }} />
                          <div>
                            <p style={{ fontFamily: 'var(--font-display)', fontSize: '16px', letterSpacing: '1px', color: 'var(--gold)', lineHeight: 1 }}>EN CURSO</p>
                            <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>Tienes un entrenamiento sin finalizar</p>
                          </div>
                        </div>
                        <button onClick={() => navigateTo('workouts')} className="btn btn-full">
                          <Play className="w-5 h-5" />
                          Continuar entrenamiento
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => navigateTo('workouts')} className="btn btn-full">
                        <Play className="w-5 h-5" />
                        Iniciar entrenamiento
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="empty">
                    <p>No hay ejercicios programados para hoy</p>
                    <button onClick={() => navigateTo('routines')} className="btn btn-secondary">
                      Configurar rutina
                    </button>
                  </div>
                )}
              </div>

              {/* Ultimo entrenamiento */}
              <div className="card">
                <div className="card-title">
                  <Award className="w-5 h-5" />
                  ULTIMO ENTRENAMIENTO
                </div>
                
                {lastWorkout ? (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                      <div>
                        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', letterSpacing: '1px', color: 'var(--white)' }}>
                          {lastWorkout.routine?.name || 'Entrenamiento'}
                        </h3>
                        <p style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                          {formatDate(lastWorkout.date)}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontFamily: 'var(--font-display)', fontSize: '28px', letterSpacing: '1px', color: 'var(--gold)', lineHeight: '1' }}>
                          {lastWorkout.total_sets || 0}
                        </p>
                        <p style={{ fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase' }}>series</p>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: 'var(--gray-400)', marginBottom: '16px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock className="w-4 h-4" />
                        {formatDuration(lastWorkout.duration_minutes)}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Dumbbell className="w-4 h-4" />
                        {lastWorkout.exercise_count || 0} ejercicios
                      </span>
                    </div>
                    
                    <a onClick={() => navigateTo('workouts')} className="link" style={{ cursor: 'pointer' }}>
                      Ver historial completo
                      <ChevronRight className="w-4 h-4" />
                    </a>
                  </div>
                ) : (
                  <div className="empty">
                    <p>Aun no has registrado entrenamientos</p>
                    <button onClick={() => navigateTo('workouts')} className="btn">
                      Empezar ahora
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Calendario semanal */}
            <div className="card">
              <div className="card-title">
                <Calendar className="w-5 h-5" />
                ESTA SEMANA
              </div>
              
              <div className="calendar-grid">
                {weekCalendar.map((day, idx) => (
                  <div key={idx} className={`calendar-day ${day.isToday ? 'today' : ''}`}>
                    <p className="calendar-day-label">{day.label.substring(0, 3)}</p>
                    <p className="calendar-day-number">{day.date.getDate()}</p>
                    <div className="calendar-dots">
                      {day.hasWorkout && <div className="calendar-dot workout" />}
                      {day.hasRoutine && !day.hasWorkout && <div className="calendar-dot pending" />}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="calendar-legend">
                <div className="legend-item">
                  <div className="legend-dot workout" />
                  <span>Entrenado</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot pending" />
                  <span>Pendiente</span>
                </div>
              </div>
            </div>

            {/* SECCION DE GRAFICOS Y PROGRESO */}
            {workouts.length > 0 && (
              <>
                {/* Records Personales */}
                <div className="card">
                  <div className="card-title">
                    <Medal className="w-5 h-5" />
                    RECORDS PERSONALES (PRs)
                  </div>
                  
                  {getPersonalRecords().length > 0 ? (
                    <div className="pr-grid">
                      {getPersonalRecords().slice(0, 6).map((pr, idx) => (
                        <div key={idx} className="pr-card">
                          <div className="card-header">
                            <div>
                              <p className="pr-name">{pr.exerciseName}</p>
                              <p className="pr-date">{formatDate(pr.date)}</p>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <p className="pr-value">{pr.maxWeight}</p>
                              <p className="pr-unit">kg</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="empty">
                      Sigue entrenando para establecer tus records personales
                    </p>
                  )}
                </div>

                {/* Grafico: Volumen Semanal */}
                <div className="card">
                  <div className="card-title">
                    <TrendingUp className="w-5 h-5" />
                    VOLUMEN SEMANAL
                  </div>
                  
                  {getWeeklyVolumeData().length > 0 ? (
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height={256}>
                        <BarChart data={getWeeklyVolumeData()}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                          <XAxis 
                            dataKey="week" 
                            tick={{ fill: '#999', fontSize: 12 }}
                            interval={0}
                            angle={-45}
                            textAnchor="end"
                            height={60}
                            stroke="#666"
                          />
                          <YAxis tick={{ fill: '#999', fontSize: 12 }} stroke="#666" />
                          <Tooltip 
                            formatter={(value) => [`${value.toLocaleString()} kg`, 'Volumen']}
                            contentStyle={{ 
                              backgroundColor: '#1a1a1a', 
                              border: '1px solid #333',
                              borderRadius: '8px',
                              color: '#f5f4f0'
                            }}
                          />
                          <Bar dataKey="volume" fill="#c8a96e" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="empty">
                      Necesitas mas entrenamientos para ver tu volumen
                    </p>
                  )}
                </div>

                {/* Grafico: Progreso por ejercicio */}
                <div className="card">
                  <div className="card-title">
                    <Activity className="w-5 h-5" />
                    PROGRESO POR EJERCICIO
                  </div>
                  
                  {(() => {
                    const exerciseHistory = {}
                    workouts.forEach(w => {
                      w.exercises?.forEach(ex => {
                        const id = ex.exercise_id || ex.exercise?.id
                        if (!exerciseHistory[id]) {
                          exerciseHistory[id] = { 
                            id, 
                            name: ex.exercise?.name || getExerciseName(id),
                            count: 0 
                          }
                        }
                        exerciseHistory[id].count++
                      })
                    })
                    
                    const topExercises = Object.values(exerciseHistory)
                      .sort((a, b) => b.count - a.count)
                      .slice(0, 3)
                    
                    if (topExercises.length === 0) return (
                      <p className="empty">
                        Registra mas entrenamientos para ver tu progreso
                      </p>
                    )
                    
                    return (
                      <div>
                        {topExercises.map(ex => {
                          const data = getExerciseProgressData(ex.id)
                          if (data.length < 2) return null
                          
                          return (
                            <div key={ex.id} className="exercise-progress">
                              <p className="exercise-name">{ex.name}</p>
                              <div style={{ height: '192px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                  <LineChart data={data}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                                    <XAxis dataKey="date" tick={{ fill: '#999', fontSize: 11 }} interval="preserveStartEnd" stroke="#666" />
                                    <YAxis tick={{ fill: '#999', fontSize: 11 }} domain={['dataMin - 5', 'dataMax + 5']} stroke="#666" />
                                    <Tooltip 
                                      formatter={(value) => [`${value} kg`, 'Peso maximo']}
                                      contentStyle={{ 
                                        backgroundColor: '#1a1a1a', 
                                        border: '1px solid #333',
                                        borderRadius: '8px',
                                        color: '#f5f4f0'
                                      }}
                                    />
                                    <Line 
                                      type="monotone" 
                                      dataKey="weight" 
                                      stroke="#c8a96e" 
                                      strokeWidth={2}
                                      dot={{ fill: '#c8a96e', r: 4 }}
                                      activeDot={{ r: 6, fill: '#f5f4f0' }}
                                    />
                                  </LineChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })()}
                </div>
              </>
            )}

          </div>
        )}
      </main>
      </PullToRefresh>
    </div>
  )
}
