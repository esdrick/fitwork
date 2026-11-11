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
import { OfflineBanner } from '@/components/OfflineBanner'
import PullToRefresh from '@/components/PullToRefresh'
import { Dumbbell, Home, Calendar, Apple, Sparkles, Database, RefreshCw, LogOut, ShieldAlert } from 'lucide-react'

function PageSkeleton({ onRefresh }) {
  return (
    <PullToRefresh onRefresh={onRefresh}>
      <div className="app-container" style={{ opacity: 0.85 }}>
        {/* Header Skeleton */}
        <header className="app-header">
          <div className="app-header-brand">
            <div className="skeleton-box" style={{ width: 28, height: 28, borderRadius: 8 }} />
            <div className="skeleton-box" style={{ width: 100, height: 22, borderRadius: 4 }} />
          </div>
          <div className="app-header-actions">
            <div className="skeleton-box" style={{ width: 36, height: 36, borderRadius: 4 }} />
            <div className="skeleton-box" style={{ width: 80, height: 28, borderRadius: 20 }} />
          </div>
        </header>

        <main className="main-container">
          {/* Title Skeleton */}
          <div style={{ marginBottom: 28 }}>
            <div className="skeleton-box" style={{ width: 200, height: 32, borderRadius: 6, marginBottom: 8 }} />
            <div className="skeleton-box" style={{ width: 260, height: 16, borderRadius: 4 }} />
          </div>

          {/* Banner Skeleton */}
          <div className="card" style={{ height: 150, padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', marginBottom: 24 }}>
            <div className="skeleton-box" style={{ width: '40%', height: 18, borderRadius: 4 }} />
            <div className="skeleton-box" style={{ width: '65%', height: 26, borderRadius: 6 }} />
            <div className="skeleton-box" style={{ width: '50%', height: 16, borderRadius: 4 }} />
          </div>

          {/* Stats Skeletons */}
          <div className="grid-2 grid-md-4" style={{ marginBottom: 24 }}>
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="stat-card" style={{ height: 80 }}>
                <div className="skeleton-box" style={{ width: 28, height: 28, borderRadius: '50%', marginBottom: 8 }} />
                <div className="skeleton-box" style={{ width: 50, height: 18, borderRadius: 4 }} />
              </div>
            ))}
          </div>

          {/* Cards Skeletons */}
          <div className="space-y-4">
            {[1, 2].map(i => (
              <div key={i} className="card" style={{ height: 100, padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="skeleton-box" style={{ width: 140, height: 18, borderRadius: 4 }} />
                  <div className="skeleton-box" style={{ width: 50, height: 18, borderRadius: 99 }} />
                </div>
                <div className="skeleton-box" style={{ width: '80%', height: 14, borderRadius: 4 }} />
              </div>
            ))}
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
          fontFamily: "'Bebas Neue', sans-serif",
          fontSize: '28px',
          letterSpacing: '3px',
          color: 'var(--white)',
          lineHeight: 1,
          marginBottom: '12px',
        }}>
          BASE DE DATOS INACCESIBLE
        </div>

        <p style={{
          fontFamily: "'DM Sans', sans-serif",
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
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', letterSpacing: '4px', color: 'var(--white)' }}>NUEVA CONTRASEÑA</div>
          <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginTop: '6px' }}>Elige una contraseña segura</p>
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
  const containerRef = useRef(null)
  const [width, setWidth] = useState(390)

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        const clientW = containerRef.current.clientWidth || containerRef.current.offsetWidth
        if (clientW > 0) setWidth(clientW)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  const leftTabs = [
    { id: 'dashboard', label: 'Inicio', icon: Home },
    { id: 'workouts', label: 'Training', icon: Dumbbell },
  ]
  const rightTabs = [
    { id: 'routines', label: 'Rutinas', icon: Calendar },
    { id: 'nutrition', label: 'Nutrición', icon: Apple },
  ]
  const isCoachActive = currentTab === 'coach'

  const handleTabClick = (id) => {
    navigateTo(id)
  }

  // Floating pill geometry with generous raised dome wrapping OVER the center button
  const W = width || 390
  const cx = W / 2
  const topY = 32       // Baseline top edge of side bars
  const rCorner = 30    // Generous Apple-style corner radius
  const bumpW = 58      // Smooth dome start half-width
  const apexY = 2       // Peak of the dome curve (30px above baseline, wrapping OVER the circle)
  const bottomY = 102   // Bottom edge of floating pill

  // Enclosed floating pill with continuous raised center dome
  const pathD = `M ${rCorner} ${topY} L ${cx - bumpW} ${topY} C ${cx - 36} ${topY}, ${cx - 30} ${apexY}, ${cx} ${apexY} C ${cx + 30} ${apexY}, ${cx + 36} ${topY}, ${cx + bumpW} ${topY} L ${W - rCorner} ${topY} A ${rCorner} ${rCorner} 0 0 1 ${W} ${topY + rCorner} L ${W} ${bottomY - rCorner} A ${rCorner} ${rCorner} 0 0 1 ${W - rCorner} ${bottomY} L ${rCorner} ${bottomY} A ${rCorner} ${rCorner} 0 0 1 0 ${bottomY - rCorner} L 0 ${topY + rCorner} A ${rCorner} ${rCorner} 0 0 1 ${rCorner} ${topY} Z`

  // Top highlight rim stroke
  const strokeD = `M 0.5 ${topY + rCorner} A ${rCorner} ${rCorner} 0 0 1 ${rCorner} ${topY + 0.5} L ${cx - bumpW} ${topY + 0.5} C ${cx - 36} ${topY + 0.5}, ${cx - 30} ${apexY + 0.5}, ${cx} ${apexY + 0.5} C ${cx + 30} ${apexY + 0.5}, ${cx + 36} ${topY + 0.5}, ${cx + bumpW} ${topY + 0.5} L ${W - rCorner} ${topY + 0.5} A ${rCorner} ${rCorner} 0 0 1 ${W - 0.5} ${topY + rCorner}`

  // Full subtle border outline
  const borderD = pathD

  return (
    <div className="floating-nav-wrapper">
      <nav ref={containerRef} className="floating-bottom-nav">
        {/* SVG curved continuous backdrop with Apple-style frosted glassmorphism */}
        <svg
          className="nav-curved-svg"
          viewBox={`0 0 ${W} ${bottomY + 2}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nav-grad-dark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c1c1e" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#121214" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#080808" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="nav-grad-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#f4f4f5" stopOpacity="0.93" />
              <stop offset="100%" stopColor="#e4e4e7" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="nav-stroke-top-dark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.45)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0.08)" />
            </linearGradient>
            <linearGradient id="nav-stroke-top-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.95)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0.08)" />
            </linearGradient>
            <linearGradient id="nav-border-outline-dark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.16)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0.04)" />
            </linearGradient>
            <linearGradient id="nav-border-outline-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(0, 0, 0, 0.08)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0.03)" />
            </linearGradient>
          </defs>
          <path d={pathD} className="nav-svg-fill" />
          <path d={borderD} className="nav-svg-border" fill="none" strokeWidth="1" />
          <path d={strokeD} className="nav-svg-stroke" fill="none" strokeWidth="1.2" />
        </svg>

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
                <Icon size={26} strokeWidth={isActive ? 2.4 : 1.8} />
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
              <Sparkles size={28} strokeWidth={2.4} />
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
                <Icon size={26} strokeWidth={isActive ? 2.4 : 1.8} />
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

  const navigateTo = (page) => {
    setPreviousPage(currentPage)
    setCurrentPage(page)
    setIsWorkoutActive(false)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }

  let page
  switch (currentPage) {
    case 'workouts':
      page = <Workouts navigateTo={navigateTo} onLogout={logout} onActiveWorkoutChange={setIsWorkoutActive} />
      break
    case 'routines':
      page = <Routines navigateTo={navigateTo} onLogout={logout} />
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
      page = <MuscleProgress navigateTo={navigateTo} onLogout={logout} previousPage={previousPage} />
      break
    case 'profile':
      page = <Profile navigateTo={navigateTo} onLogout={logout} previousPage={previousPage} />
      break
    case 'coach':
      page = <CoachChatPage navigateTo={navigateTo} previousPage={previousPage} />
      break
    case 'dashboard':
    default:
      page = <Dashboard navigateTo={navigateTo} onLogout={logout} />
  }

  return (
    <>
      {page}
      {currentPage !== 'coach' && !isWorkoutActive && <BottomNavBar currentTab={currentPage} navigateTo={navigateTo} />}
      <OfflineBanner />
    </>
  )
}
