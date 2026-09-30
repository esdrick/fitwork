import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Exercises from './pages/Exercises'
import Routines from './pages/Routines'
import Workouts from './pages/Workouts'
import Nutrition from './pages/Nutrition'
import Profile from './pages/Profile'
import Wellness from './pages/Wellness'
import CoachChatPage from './pages/CoachChatPage'
import MuscleProgress from './pages/MuscleProgress'
import { OfflineBanner } from './components/OfflineBanner'
import { Dumbbell, Home, Calendar, Apple, Sparkles } from 'lucide-react'
import PullToRefresh from './components/PullToRefresh'

import { useHaptic } from './hooks/useHaptic'

function BottomNavBar({ currentTab, navigateTo }) {
  const { vibrateTap } = useHaptic()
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
    vibrateTap?.()
    navigateTo(id)
  }

  // Exact Fitness Park continuous curved dome geometry
  const W = width || 390
  const cx = W / 2
  const topY = 22 // Baseline top edge
  const rCorner = 24 // Top corners radius
  const bumpW = 44 // Transition start from center
  const apexY = 1 // Peak of the dome curve

  const pathD = `M 0 ${topY + rCorner} A ${rCorner} ${rCorner} 0 0 1 ${rCorner} ${topY} L ${cx - bumpW} ${topY} C ${cx - 26} ${topY}, ${cx - 30} ${apexY}, ${cx} ${apexY} C ${cx + 30} ${apexY}, ${cx + 26} ${topY}, ${cx + bumpW} ${topY} L ${W - rCorner} ${topY} A ${rCorner} ${rCorner} 0 0 1 ${W} ${topY + rCorner} L ${W} 130 L 0 130 Z`

  const strokeD = `M 0.5 ${topY + rCorner} A ${rCorner} ${rCorner} 0 0 1 ${rCorner} ${topY + 0.5} L ${cx - bumpW} ${topY + 0.5} C ${cx - 26} ${topY + 0.5}, ${cx - 30} ${apexY + 0.5}, ${cx} ${apexY + 0.5} C ${cx + 30} ${apexY + 0.5}, ${cx + 26} ${topY + 0.5}, ${cx + bumpW} ${topY + 0.5} L ${W - rCorner} ${topY + 0.5} A ${rCorner} ${rCorner} 0 0 1 ${W - 0.5} ${topY + rCorner}`

  return (
    <div className="floating-nav-wrapper">
      <nav ref={containerRef} className="floating-bottom-nav">
        {/* SVG curved continuous backdrop */}
        <svg
          className="nav-curved-svg"
          viewBox={`0 0 ${W} 130`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nav-grad-dark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#151b27" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#080b10" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="nav-grad-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#f3f4f6" stopOpacity="0.99" />
            </linearGradient>
          </defs>
          <path d={pathD} className="nav-svg-fill" />
          <path d={strokeD} className="nav-svg-stroke" fill="none" strokeWidth="1" />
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
                <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
                <span className="nav-tab-label">{label}</span>
              </button>
            )
          })}

          {/* Center elevated button (FitCoach IA / Fitness Park Style) */}
          <div className="center-tab-wrapper">
            <button
              onClick={() => handleTabClick('coach')}
              className={`center-action-btn ${isCoachActive ? 'active' : ''}`}
              aria-label="FitCoach IA"
              title="FitCoach IA"
            >
              <Sparkles size={26} strokeWidth={2.4} />
            </button>
          </div>

          {rightTabs.map(({ id, label, icon: Icon }) => {
            const isActive = currentTab === id
            return (
              <button
                key={id}
                onClick={() => handleTabClick(id)}
                className={`nav-tab-btn ${isActive ? 'active' : ''}`}
                aria-label={label}
              >
                <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
                <span className="nav-tab-label">{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}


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

function ServerWakingScreen({ onRetry }) {
  const [retrying, setRetrying] = useState(false)
  const [countdown, setCountdown] = useState(20)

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

  useEffect(() => {
    if (countdown === 0 && !retrying) {
      handleRetry()
    }
  }, [countdown])

  const handleRetry = useCallback(async () => {
    if (retrying) return
    setRetrying(true)
    await onRetry()
    setRetrying(false)
    setCountdown(20)
  }, [retrying, onRetry])

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 0,
      userSelect: 'none',
      padding: '20px',
    }}>
      <div style={{ marginBottom: '16px' }}>
        <Dumbbell style={{ width: '52px', height: '52px', color: 'var(--gold)' }} />
      </div>
      <div style={{
        fontFamily: "'Bebas Neue', sans-serif",
        fontSize: '68px',
        letterSpacing: '12px',
        color: 'var(--white)',
        lineHeight: 1,
        marginBottom: '36px',
      }}>
        FITWORK
      </div>
      <p style={{
        fontFamily: "'DM Sans', sans-serif",
        fontSize: '14px',
        color: 'var(--gray-400)',
        textAlign: 'center',
        marginBottom: '8px',
        maxWidth: '280px',
      }}>
        El servidor está iniciando, esto puede tardar unos segundos.
      </p>
      <p style={{
        fontFamily: "'DM Sans', sans-serif",
        fontSize: '12px',
        color: 'var(--gray-600)',
        marginBottom: '28px',
      }}>
        {retrying ? 'Conectando...' : `Reintentando en ${countdown}s`}
      </p>
      <button
        onClick={handleRetry}
        disabled={retrying}
        className="btn"
        style={{ minWidth: '160px', opacity: retrying ? 0.6 : 1 }}
      >
        {retrying ? 'Conectando...' : 'Reintentar ahora'}
      </button>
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

function App() {
  const { isAuthenticated, loading, logout, user, recoveryMode, serverError, retryAuth } = useAuth()
  const [currentPage, setCurrentPage] = useState('dashboard')
  const [previousPage, setPreviousPage] = useState('dashboard')
  const [isWorkoutActive, setIsWorkoutActive] = useState(false)

  // Reset scroll to top when page changes or authentication changes (Must be declared before any early return)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [currentPage, isAuthenticated])

  if (loading) {
    return <PageSkeleton onRefresh={retryAuth} />
  }

  if (serverError) {
    return <ServerWakingScreen onRetry={retryAuth} />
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

  // Navegación simple entre páginas
  const navigateTo = (page) => {
    setPreviousPage(currentPage)
    setCurrentPage(page)
    setIsWorkoutActive(false)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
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

export default App
