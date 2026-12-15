'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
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
import CoachChatPage from '@/pages_components/CoachChatPage'
import WeeklySummary from '@/pages_components/WeeklySummary'
import { OfflineBanner } from '@/components/OfflineBanner'
import PullToRefresh from '@/components/PullToRefresh'
import GlobalWorkoutFloatingWidget from '@/components/GlobalWorkoutFloatingWidget'
import { Dumbbell, Home, Calendar, Apple, Sparkles, Database, RefreshCw, LogOut, ShieldAlert } from 'lucide-react'
import { useHaptic } from '@/hooks/useHaptic'

function PageSkeleton({ onRefresh }) {
  return (
    <PullToRefresh onRefresh={onRefresh}>
      <div className="app-container nrc-mono" style={{ opacity: 0.85 }}>
        {/* Top Bar Skeleton */}
        <div className="nrc-top-bar">
          <div className="skeleton-box" style={{ width: 36, height: 36, borderRadius: '50%' }} />
          <div className="nrc-top-bar-actions">
            <div className="skeleton-box" style={{ width: 36, height: 36, borderRadius: '50%' }} />
          </div>
        </div>

        {/* Large Title Block Skeleton */}
        <div className="nrc-large-title-block">
          <div className="nrc-large-title-row">
            <div>
              <div className="skeleton-box" style={{ width: 150, height: 28, borderRadius: 6, marginTop: 10, marginBottom: 8 }} />
              <div className="skeleton-box" style={{ width: 110, height: 15, borderRadius: 4 }} />
            </div>
            <div className="nrc-quick-links">
              <div className="skeleton-box" style={{ width: 70, height: 13, borderRadius: 4 }} />
              <span className="nrc-quick-dot" />
              <div className="skeleton-box" style={{ width: 70, height: 13, borderRadius: 4 }} />
            </div>
          </div>
        </div>

        <main className="main-container">
          <div className="bento-stack">
            {/* Hero Grid Skeleton: Program Card + Today State Card */}
            <div className="bento-hero-grid">
              <div className="nrc-program-card">
                <div style={{ padding: 24, minHeight: 108, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                  <div className="skeleton-box" style={{ width: 110, height: 12, borderRadius: 99 }} />
                  <div className="skeleton-box" style={{ width: '70%', height: 26, borderRadius: 6 }} />
                </div>
                <div className="nrc-program-card-bottom">
                  <div className="nrc-carousel-day-dots">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="skeleton-box" style={{ width: 24, height: 24, borderRadius: '50%' }} />
                    ))}
                  </div>
                  <div className="skeleton-box" style={{ width: '60%', height: 13, borderRadius: 4 }} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div className="skeleton-box" style={{ flex: 1, height: 46, borderRadius: 999 }} />
                    <div className="skeleton-box" style={{ width: 46, height: 46, borderRadius: 999 }} />
                  </div>
                </div>
              </div>

              <div className="today-state-card">
                <div>
                  <div className="skeleton-box" style={{ width: 110, height: 16, borderRadius: 4, marginBottom: 14 }} />
                  <div className="state-rings-grid">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="state-ring-item">
                        <div className="skeleton-box" style={{ width: 54, height: 54, borderRadius: '50%' }} />
                        <div className="skeleton-box" style={{ width: 60, height: 12, borderRadius: 4, marginTop: 10 }} />
                        <div className="skeleton-box" style={{ width: 44, height: 11, borderRadius: 4, marginTop: 4 }} />
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: 28 }}>
                  <div className="skeleton-box" style={{ width: 90, height: 16, borderRadius: 4, marginBottom: 14 }} />
                  <div className="nrc-week-strip" style={{ marginTop: 0 }}>
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="nrc-week-day">
                        <div className="skeleton-box" style={{ width: 16, height: 10, borderRadius: 2 }} />
                        <div className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
                      </div>
                    ))}
                  </div>
                  <div className="skeleton-box" style={{ width: '100%', height: 42, borderRadius: 12, marginTop: 12 }} />
                </div>
              </div>
            </div>

            {/* Metrics 2x2 Grid Skeleton */}
            <div className="nrc-metric-grid2x2">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="nrc-metric-tile">
                  <div className="nrc-metric-tile-head">
                    <div className="skeleton-box" style={{ width: 70, height: 13, borderRadius: 4 }} />
                    <div className="skeleton-box" style={{ width: 20, height: 20, borderRadius: 4 }} />
                  </div>
                  <div className="skeleton-box" style={{ width: 56, height: 20, borderRadius: 4, marginTop: 10 }} />
                  <div className="skeleton-box" style={{ width: 90, height: 12, borderRadius: 4, marginTop: 4 }} />
                </div>
              ))}
            </div>

            {/* Muscle Map / Records Split Grid Skeleton */}
            <div className="dash-split-grid">
              {[1, 2].map(i => (
                <div key={i} className="dash-compact-card">
                  <div className="dash-card-head">
                    <div className="skeleton-box" style={{ width: 140, height: 16, borderRadius: 4 }} />
                    <div className="skeleton-box" style={{ width: 84, height: 30, borderRadius: 999 }} />
                  </div>
                  {[1, 2, 3].map(j => (
                    <div key={j} style={{ marginBottom: 12 }}>
                      <div className="skeleton-box" style={{ width: '100%', height: 13, borderRadius: 4, marginBottom: 6 }} />
                      <div className="skeleton-box" style={{ width: '100%', height: 6, borderRadius: 99 }} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </main>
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

  const leftTabs = [
    { id: 'dashboard', label: 'Inicio', icon: Home },
    { id: 'workouts', label: 'Entreno', icon: Dumbbell },
  ]
  const rightTabs = [
    { id: 'routines', label: 'Rutinas', icon: Calendar },
    { id: 'nutrition', label: 'Nutrición', icon: Apple },
  ]
  const isCoachActive = currentTab === 'coach'

  const handleTabClick = (id) => {
    vibrateTap?.()
    navigateTo(id)
  }

  return (
    <div className="floating-nav-wrapper">
      <nav className="floating-bottom-nav">
        <div className="nav-content-row">
          {leftTabs.map(({ id, label, icon: Icon }) => {
            const isActive = currentTab === id
            return (
              <button
                key={id}
                onClick={() => handleTabClick(id)}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
                aria-label={label}
              >
                <Icon size={26} strokeWidth={isActive ? 2.5 : 1.9} />
                <span className="nav-tab-label">{label}</span>
              </button>
            )
          })}

          {/* Center prominent elevated button (FitCoach IA) */}
          <div className="center-tab-wrapper">
            <button
              onClick={() => handleTabClick('coach')}
              className={`center-action-btn ${isCoachActive ? 'active' : ''}`}
              aria-label="FitCoach IA"
              title="FitCoach IA"
            >
              <Sparkles size={30} strokeWidth={2.4} />
            </button>
          </div>

          {rightTabs.map(({ id, label, icon: Icon }) => {
            const isActive = currentTab === id || (id === 'nutrition' && currentTab === 'nutrition_plans')
            return (
              <button
                key={id}
                onClick={() => handleTabClick(id)}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
                aria-label={label}
              >
                <Icon size={26} strokeWidth={isActive ? 2.5 : 1.9} />
                <span className="nav-tab-label">{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default function MainPage() {
  const { isAuthenticated, loading, logout, user, recoveryMode, serverError, retryAuth } = useAuth()
  const [currentPage, setCurrentPage] = useState('dashboard')
  const [previousPage, setPreviousPage] = useState('dashboard')
  const [isWorkoutActive, setIsWorkoutActive] = useState(false)
  const [isRoutineFormActive, setIsRoutineFormActive] = useState(false)
  const [isProfileEditActive, setIsProfileEditActive] = useState(false)
  const [summaryWeekOffset, setSummaryWeekOffset] = useState(0)
  const [summaryOriginPage, setSummaryOriginPage] = useState('dashboard')
  const [coachInitialPrompt, setCoachInitialPrompt] = useState('')
  const [resumeWorkoutToken, setResumeWorkoutToken] = useState(0)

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
    if (page === 'weekly_summary') {
      if (options?.weekOffset !== undefined) {
        setSummaryWeekOffset(Math.min(0, Number(options.weekOffset) || 0))
      }
      if (currentPage !== 'weekly_summary' && currentPage !== 'coach') {
        setSummaryOriginPage(currentPage)
      }
    }
    if (options?.coachPrompt) {
      setCoachInitialPrompt(options.coachPrompt)
    }
    setPreviousPage(currentPage)
    setCurrentPage(page)
    setResumeWorkoutToken(0)
    setIsWorkoutActive(false)
    setIsRoutineFormActive(false)
    setIsProfileEditActive(false)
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
      page = <Workouts navigateTo={navigateTo} onLogout={logout} onActiveWorkoutChange={setIsWorkoutActive} previousPage={previousPage} autoResumeToken={resumeWorkoutToken} />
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

  return (
    <>
      {page}
      {currentPage !== 'coach' && !isWorkoutActive && !isRoutineFormActive && !isProfileEditActive && (
        <BottomNavBar
          currentTab={currentPage === 'weekly_summary' ? summaryOriginPage : currentPage}
          navigateTo={navigateTo}
        />
      )}
      <GlobalWorkoutFloatingWidget
        isWorkoutActive={isWorkoutActive}
        currentPage={currentPage}
        onResumeWorkout={handleResumeActiveWorkout}
      />
      <OfflineBanner />
    </>
  )
}
