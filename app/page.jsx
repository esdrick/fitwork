'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { SPRING_APPLE_UI, SOLID_PAGE_VARIANTS, SPRING_SHEET } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import Login from '@/pages_components/Login'
import Onboarding from '@/pages_components/Onboarding'
import Dashboard from '@/pages_components/Dashboard'
import Exercises from '@/pages_components/Exercises'
import Routines from '@/pages_components/Routines'
import Workouts from '@/pages_components/Workouts'
import Nutrition from '@/pages_components/Nutrition'
import Profile from '@/pages_components/Profile'
import Wellness from '@/pages_components/Wellness'
import MuscleProgress from '@/pages_components/MuscleProgress'
import StrengthProgress from '@/pages_components/StrengthProgress'
import CoachChatPage from '@/pages_components/CoachChatPage'
import WeeklySummary from '@/pages_components/WeeklySummary'
import { OfflineBanner } from '@/components/OfflineBanner'
import PullToRefresh from '@/components/PullToRefresh'
import GlobalWorkoutFloatingWidget from '@/components/GlobalWorkoutFloatingWidget'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import HealthCategoryBar, { HEALTH_CATEGORY_ORDER } from '@/components/HealthCategoryBar'
import { Dumbbell, Home, Calendar, Apple, Sparkles, Database, RefreshCw, LogOut, ShieldAlert, Sun, Moon } from 'lucide-react'
import { useHaptic } from '@/hooks/useHaptic'

const TOP_BAR_PAGES = new Set([
  'dashboard',
  'workouts',
  'wellness',
  'nutrition',
  'nutrition_plans',
  'strength',
  'weekly_summary',
  'exercises',
  'routines',
])

const PAGE_STICKY_TITLES = {
  dashboard: 'Inicio',
  workouts: 'Entrenamientos',
  wellness: 'Bienestar',
  nutrition: 'Nutrición',
  nutrition_plans: 'Nutrición',
  strength: 'Fuerza',
  weekly_summary: 'Resumen semanal',
  exercises: 'Ejercicios',
  routines: 'Rutinas',
}

function PageSkeleton({ onRefresh }) {
  return (
    <PullToRefresh onRefresh={onRefresh}>
      <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
        {/* Top Bar Skeleton */}
        <div className="nrc-top-bar">
          <div className="skeleton-box" style={{ width: 36, height: 36, borderRadius: '50%' }} />
          <div className="nrc-top-bar-actions">
            <div className="skeleton-box" style={{ width: 36, height: 36, borderRadius: '50%' }} />
          </div>
        </div>

        {/* HealthCategoryBar Pill Strip Skeleton (above Large Title, matching live Dashboard) */}
        <div className="health-category-bar-wrap" aria-hidden="true">
          <div className="health-category-scroll">
            <div className="health-category-pill is-icon-only" style={{ pointerEvents: 'none' }}>
              <div className="skeleton-box" style={{ width: 22, height: 22, borderRadius: '50%' }} />
            </div>
            {[128, 118, 126, 116].map((w, i) => (
              <div key={i} className="health-category-pill" style={{ minWidth: w, pointerEvents: 'none' }}>
                <div className="skeleton-box" style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
                  <div className="skeleton-box" style={{ width: 58, height: 10, borderRadius: 99 }} />
                  <div className="skeleton-box" style={{ width: 42, height: 12, borderRadius: 99 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Large Title Block Skeleton */}
        <div className="nrc-large-title-block">
          <div className="nrc-large-title-row">
            <div>
              <div className="skeleton-box" style={{ width: 158, height: 30, borderRadius: 10, marginTop: 4, marginBottom: 8 }} />
              <div className="skeleton-box" style={{ width: 112, height: 14, borderRadius: 6 }} />
            </div>
          </div>
        </div>

        <main className="main-container" style={{ paddingBottom: 112 }}>
          <div className="bento-stack">
            {/* Hero Grid Skeleton: Program Card + Today State Card */}
            <div className="bento-hero-grid">
              <div className="nrc-program-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="skeleton-box" style={{ width: 112, height: 12, borderRadius: 99 }} />
                  <div className="skeleton-box" style={{ width: '74%', height: 24, borderRadius: 8 }} />
                </div>
                <div className="nrc-carousel-day-dots">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="skeleton-box" style={{ width: 26, height: 26, borderRadius: '50%' }} />
                  ))}
                </div>
                <div className="skeleton-box" style={{ width: '56%', height: 13, borderRadius: 6 }} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <div className="skeleton-box" style={{ flex: 1, height: 46, borderRadius: 999 }} />
                  <div className="skeleton-box" style={{ width: 46, height: 46, borderRadius: 999 }} />
                </div>
              </div>

              <div className="today-state-card">
                <div>
                  <div className="skeleton-box" style={{ width: 120, height: 16, borderRadius: 6, marginBottom: 16 }} />
                  <div className="state-rings-grid">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="state-ring-item">
                        <div className="skeleton-box" style={{ width: 54, height: 54, borderRadius: '50%' }} />
                        <div className="skeleton-box" style={{ width: 60, height: 12, borderRadius: 6, marginTop: 10 }} />
                        <div className="skeleton-box" style={{ width: 44, height: 10, borderRadius: 6, marginTop: 5 }} />
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--separator)', paddingTop: 22 }}>
                  <div className="skeleton-box" style={{ width: 96, height: 16, borderRadius: 6, marginBottom: 14 }} />
                  <div className="nrc-week-strip" style={{ marginTop: 0 }}>
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="nrc-week-day">
                        <div className="skeleton-box" style={{ width: 14, height: 10, borderRadius: 4 }} />
                        <div className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
                      </div>
                    ))}
                  </div>
                  <div className="skeleton-box" style={{ width: '100%', height: 42, borderRadius: 999, marginTop: 14 }} />
                </div>
              </div>
            </div>

            {/* Metrics 2x2 Grid Skeleton */}
            <div className="nrc-metric-grid2x2">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="nrc-metric-tile">
                  <div className="nrc-metric-tile-head">
                    <div className="skeleton-box" style={{ width: 68, height: 13, borderRadius: 6 }} />
                    <div className="skeleton-box" style={{ width: 18, height: 18, borderRadius: '50%' }} />
                  </div>
                  <div className="skeleton-box" style={{ width: 54, height: 22, borderRadius: 6, marginTop: 10 }} />
                  <div className="skeleton-box" style={{ width: 88, height: 11, borderRadius: 6, marginTop: 6 }} />
                </div>
              ))}
            </div>

            {/* Muscle Map / Records Split Grid Skeleton */}
            <div className="dash-split-grid">
              {[1, 2].map(i => (
                <div key={i} className="dash-compact-card">
                  <div className="dash-card-head">
                    <div className="skeleton-box" style={{ width: 136, height: 16, borderRadius: 6 }} />
                    <div className="skeleton-box" style={{ width: 84, height: 30, borderRadius: 999 }} />
                  </div>
                  {[1, 2, 3].map(j => (
                    <div key={j} style={{ marginBottom: 12 }}>
                      <div className="skeleton-box" style={{ width: '100%', height: 12, borderRadius: 6, marginBottom: 6 }} />
                      <div className="skeleton-box" style={{ width: '100%', height: 6, borderRadius: 99 }} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* Floating iOS 26 Bottom Nav Skeleton */}
        <div className="floating-nav-wrapper" aria-hidden="true">
          <div className="floating-bottom-nav" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 14px' }}>
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <div className="skeleton-box" style={{ width: 24, height: 24, borderRadius: 8 }} />
                <div className="skeleton-box" style={{ width: 34, height: 9, borderRadius: 99 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PullToRefresh>
  )
}

function ServerWakingScreen({ onRetry, onLogout, user }) {
  const [retrying, setRetrying] = useState(false)
  const [countdown, setCountdown] = useState(15)

  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) {
          clearInterval(tick)
          return 0
        }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(tick)
  }, [])

  const handleRetry = useCallback(async () => {
    if (retrying) return
    setRetrying(true)
    await onRetry()
    setRetrying(false)
    setCountdown(15)
  }, [retrying, onRetry])

  useEffect(() => {
    if (countdown === 0 && !retrying) {
      handleRetry()
    }
  }, [countdown, retrying, handleRetry])

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      color: 'var(--white)',
    }}>
      <div className="card" style={{ maxWidth: '480px', width: '100%', padding: '32px 24px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: 'rgba(253, 210, 9,0.12)',
          border: '1px solid rgba(253, 210, 9,0.25)',
          marginBottom: '20px',
          color: 'var(--gold)',
        }}>
          <Database size={32} />
        </div>

        <div style={{
          fontFamily: 'var(--font-display)',
          fontSize: '22px',
          fontWeight: 700,
          letterSpacing: '-0.4px',
          color: 'var(--white)',
          lineHeight: 1.2,
          marginBottom: '12px',
        }}>
          Base de datos inaccesible
        </div>

        <p style={{
          fontFamily: 'var(--font-body)',
          fontSize: '14px',
          color: 'var(--gray-300)',
          lineHeight: '1.5',
          marginBottom: '16px',
        }}>
          No se pudo establecer conexión con la base de datos de Supabase.
        </p>

        <div style={{
          background: 'var(--gray-800)',
          border: '1px solid var(--gray-700)',
          borderRadius: 'var(--radius-md)',
          padding: '16px',
          textAlign: 'left',
          marginBottom: '24px',
          fontSize: '13px',
          color: 'var(--gray-400)',
          lineHeight: '1.6',
        }}>
          <div style={{ color: 'var(--gold)', fontWeight: 600, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldAlert size={16} /> Causa probable:
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <li>La base de datos en Supabase está **pausada** (inactiva).</li>
            <li>No hay conexión a Internet o un bloqueador de red impidió el acceso.</li>
            <li>Credenciales de base de datos desactualizadas en el entorno.</li>
          </ul>
        </div>

        <p style={{ fontSize: '12px', color: 'var(--gray-500)', marginBottom: '20px' }}>
          {retrying ? 'Intentando reconectar...' : `Reintentando automáticamente en ${countdown}s`}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            onClick={handleRetry}
            disabled={retrying}
            className="btn"
            style={{ width: '100%' }}
          >
            <RefreshCw size={16} className={retrying ? 'animate-spin' : ''} />
            {retrying ? 'Reconectando...' : 'Reintentar Conexión Ahora'}
          </button>

          {onLogout && (
            <button
              onClick={onLogout}
              className="btn-secondary"
              style={{ width: '100%' }}
            >
              <LogOut size={16} /> Volver al Inicio de Sesión
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function ResetPasswordPage() {
  const { updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) { setError('Las contraseñas no coinciden'); return }
    if (password.length < 6) { setError('Mínimo 6 caracteres'); return }
    setError('')
    setLoading(true)
    try {
      await updatePassword(password)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--black)', padding: '20px' }}>
      <div className="card" style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <Dumbbell style={{ width: '32px', height: '32px', color: 'var(--gold)', marginBottom: '12px' }} />
          <h2 style={{ color: 'var(--white)', marginBottom: '6px' }}>Nueva contraseña</h2>
          <p style={{ fontSize: 'var(--fs-card)', color: 'var(--gray-400)' }}>Elige una contraseña segura</p>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="label">Nueva contraseña</label>
            <input type="password" className="input" placeholder="Mínimo 6 caracteres" value={password} onChange={e => setPassword(e.target.value)} required autoFocus />
          </div>
          <div>
            <label className="label">Confirmar contraseña</label>
            <input type="password" className="input" placeholder="Repite la contraseña" value={confirm} onChange={e => setConfirm(e.target.value)} required />
            {confirm && password !== confirm && <p style={{ fontSize: '11px', color: 'var(--red)', marginTop: '4px' }}>Las contraseñas no coinciden</p>}
          </div>
          {error && <div className="error"><span>{error}</span></div>}
          <button type="submit" className="btn" style={{ width: '100%', marginTop: '4px' }} disabled={loading || password !== confirm}>
            {loading ? 'Guardando...' : 'Guardar contraseña'}
          </button>
        </form>
      </div>
    </div>
  )
}

function BottomNavBar({ currentTab, navigateTo }) {
  const { vibrateTap } = useHaptic()

  const tabs = [
    { id: 'dashboard', label: 'Inicio', icon: Home },
    { id: 'workouts', label: 'Entreno', icon: Dumbbell },
    { id: 'coach', label: 'Coach', icon: Sparkles },
    { id: 'routines', label: 'Rutinas', icon: Calendar },
    { id: 'nutrition', label: 'Nutrición', icon: Apple },
  ]

  const [isLensActive, setIsLensActive] = useState(false)
  const lensTimerRef = useRef(null)

  const triggerLens = () => {
    setIsLensActive(true)
    if (lensTimerRef.current) clearTimeout(lensTimerRef.current)
    lensTimerRef.current = setTimeout(() => setIsLensActive(false), 280)
  }

  useEffect(() => () => {
    if (lensTimerRef.current) clearTimeout(lensTimerRef.current)
  }, [])

  const handleTabClick = (id) => {
    vibrateTap?.()
    triggerLens()
    navigateTo(id)
  }

  return (
    <div className="floating-nav-wrapper">
      <motion.nav
        className="floating-bottom-nav"
        aria-label="Navegación principal"
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 28, opacity: 0 }}
        transition={SPRING_SHEET}
      >
        <div className="nav-content-row">
          {tabs.map(({ id, label, icon: Icon }) => {
            const isActive = currentTab === id || (id === 'nutrition' && currentTab === 'nutrition_plans')
            return (
              <motion.button
                key={id}
                onPointerDown={() => setIsLensActive(true)}
                onPointerUp={() => triggerLens()}
                onPointerCancel={() => setIsLensActive(false)}
                onClick={() => handleTabClick(id)}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                whileTap={{ scale: 1.04 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.7 }}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    className={`nav-active-pill${isLensActive ? ' is-lens' : ''}`}
                    animate={{
                      scaleX: isLensActive ? 1.12 : 1,
                      scaleY: isLensActive ? 1.22 : 1,
                    }}
                    transition={{
                      layout: SPRING_APPLE_UI,
                      scaleX: { type: 'spring', stiffness: 460, damping: 26, mass: 0.7 },
                      scaleY: { type: 'spring', stiffness: 460, damping: 26, mass: 0.7 },
                    }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={22} strokeWidth={isActive ? 2.2 : 1.85} />
                <span className="nav-tab-label">{label}</span>
              </motion.button>
            )
          })}
        </div>
      </motion.nav>
    </div>
  )
}

export default function MainPage() {
  const { isAuthenticated, loading, logout, user, recoveryMode, serverError, retryAuth } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const prefersReducedMotion = useReducedMotion()
  const [currentPage, setCurrentPage] = useState('dashboard')
  const [previousPage, setPreviousPage] = useState('dashboard')
  const [navDirection, setNavDirection] = useState(0)
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  const [isWorkoutActive, setIsWorkoutActive] = useState(false)
  const [workoutView, setWorkoutView] = useState('list')
  const [isRoutineFormActive, setIsRoutineFormActive] = useState(false)
  const [isProfileEditActive, setIsProfileEditActive] = useState(false)
  const [summaryWeekOffset, setSummaryWeekOffset] = useState(0)
  const [summaryOriginPage, setSummaryOriginPage] = useState('dashboard')
  const [strengthExerciseId, setStrengthExerciseId] = useState(null)
  const [coachInitialPrompt, setCoachInitialPrompt] = useState('')
  const [resumeWorkoutToken, setResumeWorkoutToken] = useState(0)

  // Track scroll position for compact sticky top bar
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Desactivar restauración automática de scroll del navegador para evitar que recuerde posiciones desfasadas
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  // Forzar que el inicio de cada pantalla nueva se sitúe siempre en la parte superior (0, 0)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const resetScroll = () => {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
    resetScroll()
    const raf = requestAnimationFrame(resetScroll)
    const timer = setTimeout(resetScroll, 50)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
    }
  }, [currentPage])

  const handleResumeActiveWorkout = () => {
    setResumeWorkoutToken(t => t + 1)
    if (currentPage !== 'workouts') {
      setPreviousPage(currentPage)
      setCurrentPage('workouts')
      setIsRoutineFormActive(false)
      setIsProfileEditActive(false)
    }
  }

  const navigateTo = (page, options = {}) => {
    const norm = (p) => (p === 'nutrition_plans' ? 'nutrition' : p)
    const fromIdx = HEALTH_CATEGORY_ORDER.indexOf(norm(currentPage))
    const toIdx = HEALTH_CATEGORY_ORDER.indexOf(norm(page))
    if (!prefersReducedMotion && fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      setNavDirection(toIdx > fromIdx ? 1 : -1)
    } else {
      setNavDirection(0)
    }

    if (page === 'weekly_summary') {
      if (options?.weekOffset !== undefined) {
        setSummaryWeekOffset(Math.min(0, Number(options.weekOffset) || 0))
      }
      if (currentPage !== 'weekly_summary' && currentPage !== 'coach') {
        setSummaryOriginPage(currentPage)
      }
    }
    if (page === 'strength') {
      setStrengthExerciseId(options?.exerciseId ?? null)
    }
    if (options?.coachPrompt) {
      setCoachInitialPrompt(options.coachPrompt)
    }
    setPreviousPage(currentPage)
    setCurrentPage(page)
    setResumeWorkoutToken(0)
    setIsWorkoutActive(false)
    setWorkoutView('list')
    setIsRoutineFormActive(false)
    setIsProfileEditActive(false)
    setTitleCollapsed(false)
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
  }

  if (loading) {
    return <PageSkeleton onRefresh={retryAuth} />
  }

  if (serverError) {
    return <ServerWakingScreen onRetry={retryAuth} onLogout={logout} user={user} />
  }

  if (recoveryMode) {
    return <ResetPasswordPage />
  }

  if (!isAuthenticated) {
    return <Login />
  }

  if (!user?.onboarding_completed) {
    return <Onboarding />
  }

  let page
  switch (currentPage) {
    case 'workouts':
      page = <Workouts navigateTo={navigateTo} onLogout={logout} onActiveWorkoutChange={setIsWorkoutActive} onViewChange={setWorkoutView} previousPage={previousPage} autoResumeToken={resumeWorkoutToken} />
      break
    case 'routines':
      page = <Routines navigateTo={navigateTo} onLogout={logout} onFormViewChange={setIsRoutineFormActive} />
      break
    case 'exercises':
      page = <Exercises navigateTo={navigateTo} onLogout={logout} />
      break
    case 'nutrition':
      page = <Nutrition navigateTo={navigateTo} onLogout={logout} />
      break
    case 'nutrition_plans':
      page = <Nutrition initialTab="plans" navigateTo={navigateTo} onLogout={logout} />
      break
    case 'wellness':
      page = <Wellness navigateTo={navigateTo} onLogout={logout} />
      break
    case 'strength':
      page = (
        <StrengthProgress
          navigateTo={navigateTo}
          previousPage={previousPage}
          initialExerciseId={strengthExerciseId}
        />
      )
      break
    case 'muscle_map':
      page = (
        <MuscleProgress
          navigateTo={navigateTo}
          onLogout={logout}
          previousPage={previousPage}
          initialPeriod={previousPage === 'weekly_summary' ? 'week' : 'all'}
        />
      )
      break
    case 'weekly_summary':
      page = (
        <WeeklySummary
          navigateTo={navigateTo}
          onLogout={logout}
          previousPage={summaryOriginPage}
          initialWeekOffset={summaryWeekOffset}
          onWeekOffsetChange={setSummaryWeekOffset}
          onAskCoach={(prompt, wkOffset) => {
            setSummaryWeekOffset(Math.min(0, Number(wkOffset) || 0))
            navigateTo('coach', { coachPrompt: prompt })
          }}
        />
      )
      break
    case 'profile':
      page = <Profile navigateTo={navigateTo} onLogout={logout} previousPage={previousPage} onEditViewChange={setIsProfileEditActive} />
      break
    case 'coach':
      page = (
        <CoachChatPage
          navigateTo={navigateTo}
          previousPage={previousPage}
          initialPrompt={coachInitialPrompt}
          onClearInitialPrompt={() => setCoachInitialPrompt('')}
        />
      )
      break
    case 'dashboard':
    default:
      page = <Dashboard navigateTo={navigateTo} onLogout={logout} />
  }

  const showBottomNav = currentPage !== 'coach' && !isWorkoutActive && !isRoutineFormActive && !isProfileEditActive
  const showPersistentTopChrome =
    TOP_BAR_PAGES.has(currentPage) &&
    !(currentPage === 'workouts' && (isWorkoutActive || workoutView !== 'list')) &&
    !(currentPage === 'routines' && isRoutineFormActive)
  const activeCategoryId = currentPage === 'nutrition_plans' ? 'nutrition' : currentPage
  const userInitials = (user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()
  const effectiveDirection = prefersReducedMotion ? 0 : navDirection

  return (
    <>
      {showPersistentTopChrome && (
        <>
          <div className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}>
            <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
              {userInitials}
            </button>
            <span className="nrc-sticky-title">{PAGE_STICKY_TITLES[currentPage] || 'Inicio'}</span>
            <div className="nrc-top-bar-actions">
              <HeaderSyncIndicator />
              <button type="button" onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
                {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
              </button>
            </div>
          </div>
          <HealthCategoryBar
            activeId={activeCategoryId}
            onSelect={(targetPage) => {
              if (targetPage !== activeCategoryId) navigateTo(targetPage)
            }}
          />
        </>
      )}
      <div className={`page-transition-stage${showPersistentTopChrome ? ' has-persistent-top' : ''}`}>
        <AnimatePresence mode="popLayout" initial={false} custom={effectiveDirection}>
          <motion.div
            key={currentPage}
            custom={effectiveDirection}
            variants={SOLID_PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ width: '100%' }}
          >
            {page}
          </motion.div>
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {showBottomNav && (
          <BottomNavBar
            key="bottom-nav"
            currentTab={currentPage === 'weekly_summary' ? summaryOriginPage : currentPage}
            navigateTo={navigateTo}
          />
        )}
      </AnimatePresence>
      <GlobalWorkoutFloatingWidget
        isWorkoutActive={isWorkoutActive}
        currentPage={currentPage}
        onResumeWorkout={handleResumeActiveWorkout}
      />
      <OfflineBanner />
    </>
  )
}
