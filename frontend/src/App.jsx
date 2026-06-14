import { useState, useEffect, useCallback } from 'react'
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
import { OfflineBanner } from './components/OfflineBanner'
import { Dumbbell } from 'lucide-react'
import PullToRefresh from './components/PullToRefresh'

const SPLASH_PHRASES = [
  'Conectando al servidor...',
  'Preparando tu perfil...',
  'Cargando tus rutinas...',
  'Calculando tu progreso...',
  'Ya casi está todo listo...',
]

function SplashScreen({ onRefresh }) {
  const [phraseIdx, setPhraseIdx] = useState(0)
  const [phraseVisible, setPhraseVisible] = useState(true)

  useEffect(() => {
    const id = setInterval(() => {
      setPhraseVisible(false)
      setTimeout(() => {
        setPhraseIdx(i => (i + 1) % SPLASH_PHRASES.length)
        setPhraseVisible(true)
      }, 300)
    }, 2200)
    return () => clearInterval(id)
  }, [])

  return (
    <PullToRefresh onRefresh={onRefresh}>
    <div style={{
      minHeight: '100vh',
      background: 'var(--black)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 0,
      userSelect: 'none',
    }}>
      {/* Logo icon */}
      <div style={{ animation: 'splash-pulse 2.4s ease-in-out infinite', marginBottom: '16px' }}>
        <Dumbbell style={{ width: '52px', height: '52px', color: 'var(--gold)' }} />
      </div>

      {/* Brand name */}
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

      {/* Shimmer bar */}
      <div style={{
        width: '160px',
        height: '2px',
        background: 'var(--gray-800)',
        borderRadius: '2px',
        overflow: 'hidden',
        marginBottom: '28px',
      }}>
        <div style={{
          height: '100%',
          width: '45%',
          background: 'linear-gradient(90deg, transparent, var(--gold), transparent)',
          animation: 'splash-shimmer 1.5s ease-in-out infinite',
        }} />
      </div>

      {/* Rotating phrase */}
      <p style={{
        fontFamily: "'DM Sans', sans-serif",
        fontSize: '13px',
        color: 'var(--gray-500)',
        letterSpacing: '0.3px',
        height: '20px',
        transition: 'opacity 0.25s ease',
        opacity: phraseVisible ? 1 : 0,
        margin: 0,
      }}>
        {SPLASH_PHRASES[phraseIdx]}
      </p>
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

  if (loading) {
    return <SplashScreen onRefresh={retryAuth} />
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
  const navigateTo = (page) => setCurrentPage(page)

  let page
  switch (currentPage) {
    case 'workouts':
      page = <Workouts navigateTo={navigateTo} onLogout={logout} />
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
    case 'wellness':
      page = <Wellness navigateTo={navigateTo} onLogout={logout} />
      break
    case 'profile':
      page = <Profile navigateTo={navigateTo} onLogout={logout} />
      break
    case 'coach':
      page = <CoachChatPage navigateTo={navigateTo} />
      break
    case 'dashboard':
    default:
      page = <Dashboard navigateTo={navigateTo} onLogout={logout} />
  }

  return (
    <>
      {page}
      <OfflineBanner />
    </>
  )
}

export default App
