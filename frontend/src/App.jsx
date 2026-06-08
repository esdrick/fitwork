import { useState, useEffect } from 'react'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Exercises from './pages/Exercises'
import Routines from './pages/Routines'
import Workouts from './pages/Workouts'
import Nutrition from './pages/Nutrition'
import Profile from './pages/Profile'
import CoachChat from './components/CoachChat'
import { Dumbbell } from 'lucide-react'

const SPLASH_PHRASES = [
  'Preparando tu perfil...',
  'Cargando tus rutinas...',
  'Calculando tu progreso...',
  'Ya casi está todo listo...',
]

function SplashScreen() {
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
  )
}

function App() {
  const { isAuthenticated, loading, logout, user } = useAuth()
  const [currentPage, setCurrentPage] = useState('dashboard')

  if (loading) {
    return <SplashScreen />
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
    case 'profile':
      page = <Profile navigateTo={navigateTo} onLogout={logout} />
      break
    case 'dashboard':
    default:
      page = <Dashboard navigateTo={navigateTo} onLogout={logout} />
  }

  return (
    <>
      {page}
      <CoachChat />
    </>
  )
}

export default App
