import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Dumbbell, Loader2 } from 'lucide-react'

export default function Login() {
  const [isLogin, setIsLogin] = useState(true)
  const [formData, setFormData] = useState({ email: '', username: '', password: '', full_name: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isLogin) await login(formData.username, formData.password)
      else await register(formData)
    } catch (err) {
      setError(err.response?.data?.detail || 'Error en la autenticación')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))

  const switchMode = () => { setIsLogin(!isLogin); setError('') }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at top, rgba(200,169,110,0.06) 0%, var(--black) 65%)',
      padding: '20px',
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '420px' }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '64px', height: '64px', borderRadius: '50%',
            background: 'rgba(200,169,110,0.12)', border: '1px solid rgba(200,169,110,0.25)',
            marginBottom: '16px',
          }}>
            <Dumbbell style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', letterSpacing: '5px', color: 'var(--white)' }}>
            FITWORK
          </div>
          <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginTop: '6px' }}>
            {isLogin ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}
          </p>
        </div>

        {/* Tabs */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr',
          background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)',
          padding: '3px', marginBottom: '24px',
        }}>
          {['Acceder', 'Registrarse'].map((label, i) => {
            const active = isLogin ? i === 0 : i === 1
            return (
              <button key={label} onClick={() => { setIsLogin(i === 0); setError('') }} style={{
                padding: '9px', border: 'none', borderRadius: 'var(--radius-sm)',
                background: active ? 'var(--gray-900)' : 'transparent',
                color: active ? 'var(--white)' : 'var(--gray-500)',
                fontFamily: 'var(--font-body)', fontSize: '13px', fontWeight: active ? 500 : 400,
                cursor: 'pointer', transition: 'all var(--transition)',
                borderBottom: active ? '1px solid var(--gold)' : '1px solid transparent',
              }}>
                {label}
              </button>
            )
          })}
        </div>

        {error && (
          <div className="error" style={{ marginBottom: '20px' }}>
            <span>{error}</span>
            <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '12px', marginLeft: '8px' }}>✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!isLogin && (
            <div>
              <label className="label">Email</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} className="input" placeholder="tu@email.com" required />
            </div>
          )}
          <div>
            <label className="label">Usuario</label>
            <input type="text" name="username" value={formData.username} onChange={handleChange} className="input" placeholder="tu_usuario" autoComplete="username" required />
          </div>
          {!isLogin && (
            <div>
              <label className="label">Nombre completo</label>
              <input type="text" name="full_name" value={formData.full_name} onChange={handleChange} className="input" placeholder="Juan Pérez" />
            </div>
          )}
          <div>
            <label className="label">Contraseña</label>
            <input type="password" name="password" value={formData.password} onChange={handleChange} className="input" placeholder="••••••••" autoComplete={isLogin ? 'current-password' : 'new-password'} required />
          </div>

          <button type="submit" disabled={loading} className="btn" style={{ width: '100%', marginTop: '8px' }}>
            {loading
              ? <Loader2 style={{ width: '18px', height: '18px', animation: 'spin 1s linear infinite' }} />
              : (isLogin ? 'Iniciar Sesión' : 'Crear Cuenta')
            }
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '12px', color: 'var(--gray-500)' }}>
          {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          <button onClick={switchMode} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '12px', cursor: 'pointer', padding: 0 }}>
            {isLogin ? 'Regístrate' : 'Inicia sesión'}
          </button>
        </p>

      </div>
    </div>
  )
}
