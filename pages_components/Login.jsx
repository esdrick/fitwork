'use client'

import { useState, useRef, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { Dumbbell, Loader2, KeyRound, Mail, ArrowLeft, RefreshCw } from 'lucide-react'

export default function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot' | 'verify_otp'
  const isLogin = mode === 'login'
  const [formData, setFormData] = useState({ email: '', password: '', confirm_password: '', full_name: '' })
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const otpInputsRef = useRef([])
  const [resendTimer, setResendTimer] = useState(0)

  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  const { login, register, verifySignupOtp, resendOtp, sendPasswordReset } = useAuth()

  useEffect(() => {
    let interval
    if (resendTimer > 0) {
      interval = setInterval(() => setResendTimer(t => t - 1), 1000)
    }
    return () => clearInterval(interval)
  }, [resendTimer])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (mode === 'forgot') {
      setLoading(true)
      try {
        await sendPasswordReset(formData.email)
        setInfo('Te hemos enviado un enlace para restablecer tu contraseña. Revisa tu email.')
      } catch (err) {
        setError(err.message || 'Error al enviar el email')
      } finally {
        setLoading(false)
      }
      return
    }

    if (mode === 'verify_otp') {
      const code = otpDigits.join('')
      if (code.length < 6) {
        setError('Por favor ingresa el código completo de 6 dígitos')
        return
      }
      setLoading(true)
      try {
        await verifySignupOtp(formData.email, code)
      } catch (err) {
        setError(err.message || 'Código inválido o expirado. Inténtalo de nuevo.')
      } finally {
        setLoading(false)
      }
      return
    }

    if (!isLogin && formData.password !== formData.confirm_password) {
      setError('Las contraseñas no coinciden')
      return
    }

    setLoading(true)
    try {
      if (isLogin) {
        await login(formData.email, formData.password)
      } else {
        await register(formData)
        setMode('verify_otp')
        setResendTimer(45)
        setInfo(`Enviamos un código de 6 dígitos a ${formData.email}`)
      }
    } catch (err) {
      if (err.message === 'CONFIRM_EMAIL') {
        setMode('verify_otp')
        setResendTimer(45)
        setInfo(`Te hemos enviado un código de 6 dígitos a ${formData.email}`)
      } else {
        setError(err.message || err.response?.data?.detail || 'Error en la autenticación')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))

  const switchMode = (m) => {
    setMode(m)
    setError('')
    setInfo('')
    setOtpDigits(['', '', '', '', '', ''])
  }

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return
    const newDigits = [...otpDigits]
    newDigits[index] = value.slice(-1)
    setOtpDigits(newDigits)

    if (value && index < 5) {
      otpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus()
    }
  }

  const handleOtpPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').trim()
    if (/^\d{6}$/.test(pasted)) {
      const digits = pasted.split('')
      setOtpDigits(digits)
      otpInputsRef.current[5]?.focus()
    }
  }

  const handleResendCode = async () => {
    if (resendTimer > 0 || !formData.email) return
    setError('')
    setInfo('')
    try {
      await resendOtp(formData.email)
      setInfo(`Código reenviado con éxito a ${formData.email}`)
      setResendTimer(45)
    } catch (err) {
      setError(err.message || 'No se pudo reenviar el código.')
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--black)',
      padding: '20px',
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '420px' }}>

        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '64px', height: '64px', borderRadius: '50%',
            background: 'rgba(200,169,110,0.12)', border: '1px solid rgba(200,169,110,0.25)',
            marginBottom: '16px',
          }}>
            {mode === 'verify_otp' ? (
              <KeyRound style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
            ) : (
              <Dumbbell style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
            )}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', letterSpacing: '5px', color: 'var(--white)' }}>
            FITWORK
          </div>
          <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginTop: '6px' }}>
            {mode === 'verify_otp' ? 'Verificación de cuenta' : isLogin ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}
          </p>
        </div>

        {mode !== 'forgot' && mode !== 'verify_otp' && (
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr',
            background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)',
            padding: '3px', marginBottom: '24px',
          }}>
            {[['login', 'Acceder'], ['register', 'Registrarse']].map(([m, label]) => {
              const active = mode === m
              return (
                <button key={m} onClick={() => switchMode(m)} style={{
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
        )}

        {mode === 'forgot' && (
          <div style={{ marginBottom: '24px' }}>
            <button onClick={() => switchMode('login')} style={{ background: 'none', border: 'none', color: 'var(--gray-400)', fontSize: '12px', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ArrowLeft size={14} /> Volver al login
            </button>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', letterSpacing: '2px', color: 'var(--white)', marginTop: '12px' }}>RECUPERAR CONTRASEÑA</p>
            <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>Escribe tu email y te enviamos un enlace para restablecer la contraseña.</p>
          </div>
        )}

        {mode === 'verify_otp' && (
          <div style={{ marginBottom: '24px', textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '20px', letterSpacing: '2px', color: 'var(--white)' }}>
              CÓDIGO DE VERIFICACIÓN
            </p>
            <p style={{ fontSize: '13px', color: 'var(--gray-300)', marginTop: '8px', lineHeight: '1.5' }}>
              Ingresa el código de 6 dígitos enviado a:<br />
              <strong style={{ color: 'var(--gold)' }}>{formData.email}</strong>
            </p>
          </div>
        )}

        {info && (
          <div style={{
            marginBottom: '20px', padding: '12px 14px', borderRadius: 'var(--radius-sm)',
            background: 'rgba(200,169,110,0.10)', border: '1px solid rgba(200,169,110,0.30)',
            color: 'var(--gold)', fontSize: '13px', lineHeight: '1.5', textAlign: 'center'
          }}>
            📩 {info}
          </div>
        )}

        {error && (
          <div className="error" style={{ marginBottom: '20px' }}>
            <span>{error}</span>
            <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '12px', marginLeft: '8px' }}>✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {mode === 'verify_otp' ? (
            <div>
              <div
                onPaste={handleOtpPaste}
                style={{
                  display: 'flex',
                  gap: '8px',
                  justifyContent: 'center',
                  marginBottom: '20px',
                }}
              >
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={el => otpInputsRef.current[idx] = el}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleOtpChange(idx, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(idx, e)}
                    autoFocus={idx === 0}
                    style={{
                      width: '46px',
                      height: '54px',
                      textAlign: 'center',
                      fontSize: '22px',
                      fontFamily: 'var(--font-display)',
                      letterSpacing: '1px',
                      background: 'var(--gray-800)',
                      border: digit ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--white)',
                      outline: 'none',
                    }}
                  />
                ))}
              </div>

              <button type="submit" disabled={loading || otpDigits.join('').length < 6} className="btn" style={{ width: '100%' }}>
                {loading
                  ? <Loader2 style={{ width: '18px', height: '18px', animation: 'spin 1s linear infinite' }} />
                  : 'Verificar y Entrar'
                }
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', fontSize: '12px' }}>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  style={{ background: 'none', border: 'none', color: 'var(--gray-500)', cursor: 'pointer', padding: 0 }}
                >
                  ← Cambiar email
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendTimer > 0}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: resendTimer > 0 ? 'var(--gray-600)' : 'var(--gold)',
                    cursor: resendTimer > 0 ? 'default' : 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <RefreshCw size={12} />
                  {resendTimer > 0 ? `Reenviar en ${resendTimer}s` : 'Reenviar código'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="label">Email</label>
                <input type="email" name="email" value={formData.email} onChange={handleChange} className="input" placeholder="tu@email.com" autoComplete="email" required />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="label">Nombre completo</label>
                  <input type="text" name="full_name" value={formData.full_name} onChange={handleChange} className="input" placeholder="Juan Pérez" />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <label className="label">Contraseña</label>
                  <input type="password" name="password" value={formData.password} onChange={handleChange} className="input" placeholder="••••••••" autoComplete={isLogin ? 'current-password' : 'new-password'} required />
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="label">Confirmar contraseña</label>
                  <input type="password" name="password" value={formData.password} onChange={handleChange} style={{ display: 'none' }} />
                  <input type="password" name="confirm_password" value={formData.confirm_password} onChange={handleChange} className="input" placeholder="••••••••" autoComplete="new-password" required />
                  {formData.confirm_password && formData.password !== formData.confirm_password && (
                    <p style={{ fontSize: '11px', color: 'var(--red)', marginTop: '4px' }}>Las contraseñas no coinciden</p>
                  )}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn" style={{ width: '100%', marginTop: '8px' }}>
                {loading
                  ? <Loader2 style={{ width: '18px', height: '18px', animation: 'spin 1s linear infinite' }} />
                  : mode === 'login' ? 'Iniciar Sesión'
                  : mode === 'register' ? 'Crear Cuenta'
                  : 'Enviar enlace'
                }
              </button>
            </>
          )}
        </form>

        {isLogin && (
          <div style={{ textAlign: 'center', marginTop: '12px' }}>
            <button onClick={() => switchMode('forgot')} style={{ background: 'none', border: 'none', color: 'var(--gray-500)', fontSize: '12px', cursor: 'pointer', padding: 0 }}>
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        )}

        {mode !== 'forgot' && mode !== 'verify_otp' && (
          <p style={{ textAlign: 'center', marginTop: '12px', fontSize: '12px', color: 'var(--gray-500)' }}>
            {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
            <button onClick={() => switchMode(isLogin ? 'register' : 'login')} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '12px', cursor: 'pointer', padding: 0 }}>
              {isLogin ? 'Regístrate' : 'Inicia sesión'}
            </button>
          </p>
        )}

      </div>
    </div>
  )
}
