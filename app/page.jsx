'use client'

import { useState, useEffect, useCallback } from 'react'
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
import CoachChatPage from '@/pages_components/CoachChatPage'
import { OfflineBanner } from '@/components/OfflineBanner'
import PullToRefresh from '@/components/PullToRefresh'
import { Dumbbell, Database, RefreshCw, LogOut, ShieldAlert } from 'lucide-react'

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
        <div style={{ animation: 'splash-pulse 2.4s ease-in-out infinite', marginBottom: '16px' }}>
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
          background: 'rgba(200,169,110,0.12)',
          border: '1px solid rgba(200,169,110,0.25)',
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

export default function MainPage() {
  const { isAuthenticated, loading, logout, user, recoveryMode, serverError, retryAuth } = useAuth()
  const [currentPage, setCurrentPage] = useState('dashboard')

  if (loading) {
    return <SplashScreen onRefresh={retryAuth} />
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
