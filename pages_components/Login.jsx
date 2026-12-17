'use client'

import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { SPRING_LIQUID, SPRING_PAGE } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'
import { authService } from '@/services/auth'
import { Dumbbell, Loader2, KeyRound, Mail, ArrowLeft, RefreshCw, ShieldCheck, Eye, EyeOff } from 'lucide-react'

export default function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot' | 'verify_signup_otp' | 'verify_reset_otp'
  const isLogin = mode === 'login'
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirm_password: '',
    full_name: '',
    new_password: '',
    confirm_new_password: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '', '', ''])
  const otpInputsRef = useRef([])
  const [resendTimer, setResendTimer] = useState(0)

  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  const {
    login,
    register,
    verifySignupOtp,
    resendOtp,
    sendPasswordReset,
    resetPasswordWithOtp,
  } = useAuth()

  useEffect(() => {
    let interval
    if (resendTimer > 0) {
      interval = setInterval(() => setResendTimer((t) => t - 1), 1000)
    }
    return () => clearInterval(interval)
  }, [resendTimer])

  const handleChange = (e) =>
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const switchMode = (m) => {
    setMode(m)
    setError('')
    setInfo('')
    setOtpDigits(['', '', '', '', '', '', '', ''])
  }

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return
    const newDigits = [...otpDigits]
    newDigits[index] = value.slice(-1)
    setOtpDigits(newDigits)

    if (value && index < 7) {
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
    if (/^\d{6,8}$/.test(pasted)) {
      const digits = pasted.split('')
      const newDigits = ['', '', '', '', '', '', '', '']
      digits.forEach((d, i) => {
        if (i < 8) newDigits[i] = d
      })
      setOtpDigits(newDigits)
      otpInputsRef.current[Math.min(digits.length - 1, 7)]?.focus()
    }
  }

  const handleResendCode = async () => {
    if (resendTimer > 0 || !formData.email) return
    setError('')
    setInfo('')
    setLoading(true)
    try {
      if (mode === 'verify_reset_otp') {
        await sendPasswordReset(formData.email)
      } else {
        await resendOtp(formData.email, 'signup')
      }
      setInfo(`Código reenviado con éxito a ${formData.email}`)
      setResendTimer(60)
    } catch (err) {
      setError(err.message || 'No se pudo reenviar el código.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')

    // 1. MODO: SOLICITAR PIN DE RECUPERACIÓN
    if (mode === 'forgot') {
      if (!formData.email) {
        setError('Por favor ingresa tu correo electrónico')
        return
      }
      setLoading(true)
      try {
        // Validar si el correo existe antes de enviar (si el backend está disponible)
        try {
          const emailCheck = await authService.checkEmail(formData.email)
          if (emailCheck && emailCheck.exists === false) {
            setError('No existe ninguna cuenta registrada con este correo electrónico.')
            setLoading(false)
            return
          }
        } catch (checkErr) {
          console.warn('[Auth] Check email endpoint unreachable, continuing with Supabase reset:', checkErr?.message)
        }

        await sendPasswordReset(formData.email)
        setMode('verify_reset_otp')
        setResendTimer(60)
        setInfo(`Hemos enviado un código PIN a ${formData.email}`)
      } catch (err) {
        const msg = err.message || ''
        if (msg.includes('550') || msg.toLowerCase().includes('testing email') || msg.toLowerCase().includes('only send')) {
          setError('Modo de prueba de Resend: Solo puedes enviar correos a la dirección con la que te registraste en Resend. Para enviar a otros correos, debes verificar tu dominio en resend.com/domains.')
        } else if (msg.toLowerCase().includes('rate limit') || msg.toLowerCase().includes('over_email_send_rate_limit')) {
          setError('Se ha alcanzado el límite de envíos por minuto. Por favor espera unos momentos.')
        } else {
          setError(err.message || 'Error al enviar el código de recuperación')
        }
      } finally {
        setLoading(false)
      }
      return
    }

    // 2. MODO: VERIFICAR PIN DE RECUPERACIÓN Y ASIGNAR NUEVA CONTRASEÑA
    if (mode === 'verify_reset_otp') {
      const code = otpDigits.join('')
      if (code.length < 6) {
        setError('Por favor ingresa el código PIN completo')
        return
      }
      if (!formData.new_password || formData.new_password.length < 6) {
        setError('La nueva contraseña debe tener al menos 6 caracteres')
        return
      }
      if (formData.new_password !== formData.confirm_new_password) {
        setError('Las contraseñas no coinciden')
        return
      }
      setLoading(true)
      try {
        await resetPasswordWithOtp(formData.email, code, formData.new_password)
        setMode('login')
        setFormData((prev) => ({
          ...prev,
          password: '',
          confirm_password: '',
          new_password: '',
          confirm_new_password: '',
        }))
        setInfo('¡Contraseña actualizada con éxito! Ya puedes iniciar sesión con tu nueva clave.')
      } catch (err) {
        setError(err.message || 'Código inválido o expirado. Inténtalo de nuevo.')
      } finally {
        setLoading(false)
      }
      return
    }

    // 3. MODO: VERIFICAR PIN DE REGISTRO
    if (mode === 'verify_signup_otp') {
      const code = otpDigits.join('')
      if (code.length < 6) {
        setError('Por favor ingresa el código PIN completo')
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

    // 4. VALIDACIÓN DE CONTRASEÑAS EN REGISTRO
    if (!isLogin && formData.password !== formData.confirm_password) {
      setError('Las contraseñas no coinciden')
      return
    }

    // 5. LOGIN O REGISTRO
    setLoading(true)
    try {
      if (isLogin) {
        await login(formData.email, formData.password)
      } else {
        const result = await register(formData)
        // Si Supabase requiere confirmación por correo (sin sesión devuelta)
        if (!result?.session) {
          setMode('verify_signup_otp')
          setResendTimer(60)
          setInfo(`Te hemos enviado un código de 6 dígitos a ${formData.email}`)
        }
      }
    } catch (err) {
      if (err.message === 'CONFIRM_EMAIL') {
        setMode('verify_signup_otp')
        setResendTimer(60)
        setInfo(`Te hemos enviado un código de 6 dígitos a ${formData.email}`)
      } else {
        setError(err.message || err.response?.data?.detail || 'Error en la autenticación')
      }
    } finally {
      setLoading(false)
    }
  }

  const isOtpMode = mode === 'verify_signup_otp' || mode === 'verify_reset_otp'

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--black)',
        padding: '24px 20px',
        paddingTop: 'max(24px, env(safe-area-inset-top, 24px))',
        paddingBottom: 'max(24px, env(safe-area-inset-bottom, 24px))',
      }}
    >
      <div style={{ width: '100%', maxWidth: '380px' }}>
        {/* Header / App Icon & Title */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '64px',
              height: '64px',
              borderRadius: '18px',
              background: 'linear-gradient(145deg, rgba(var(--gold-rgb), 0.18), rgba(var(--gold-rgb), 0.06))',
              border: '1px solid rgba(var(--gold-rgb), 0.25)',
              marginBottom: '16px',
            }}
          >
            {isOtpMode ? (
              <KeyRound style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
            ) : mode === 'forgot' ? (
              <Mail style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
            ) : (
              <Dumbbell style={{ width: '28px', height: '28px', color: 'var(--gold)' }} />
            )}
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '30px',
              fontWeight: 800,
              letterSpacing: '-0.6px',
              color: 'var(--white)',
              lineHeight: 1.1,
              margin: 0,
            }}
          >
            FitWork
          </h1>
          <p style={{ fontSize: '14.5px', color: 'var(--gray-400)', marginTop: '6px', letterSpacing: '-0.1px' }}>
            {mode === 'verify_signup_otp'
              ? 'Verificación de seguridad'
              : mode === 'verify_reset_otp'
              ? 'Restablecer contraseña'
              : mode === 'forgot'
              ? 'Recuperar cuenta'
              : isLogin
              ? 'Inicia sesión para continuar'
              : 'Crea tu cuenta personal'}
          </p>
        </div>

        {/* Native iOS Segmented Picker with Liquid Glass sliding pill */}
        {!isOtpMode && mode !== 'forgot' && (
          <div className="ios-segmented" style={{ marginBottom: '20px' }}>
            {[
              ['login', 'Acceder'],
              ['register', 'Registrarse'],
            ].map(([m, label]) => {
              const active = mode === m
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`ios-segmented-btn ${active ? 'active' : ''}`}
                  style={{ position: 'relative', background: 'transparent' }}
                >
                  {active && (
                    <motion.span
                      layoutId="login-mode-pill"
                      className="liquid-active-pill"
                      transition={SPRING_LIQUID}
                      aria-hidden="true"
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 2 }}>{label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Back link for Forgot / OTP */}
        {(isOtpMode || mode === 'forgot') && (
          <div style={{ marginBottom: '16px' }}>
            <button
              type="button"
              onClick={() => switchMode(mode === 'verify_signup_otp' ? 'register' : 'login')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold)',
                fontSize: '14px',
                fontWeight: 500,
                cursor: 'pointer',
                padding: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <ArrowLeft size={16} />
              {mode === 'verify_signup_otp' ? 'Volver al registro' : 'Volver a iniciar sesión'}
            </button>
          </div>
        )}

        {/* Info Banner */}
        {info && (
          <div
            style={{
              marginBottom: '16px',
              padding: '12px 14px',
              borderRadius: '14px',
              background: 'rgba(59,130,246,0.10)',
              border: '1px solid rgba(59,130,246,0.28)',
              color: '#93c5fd',
              fontSize: '13px',
              lineHeight: '1.45',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{info}</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="error" style={{ marginBottom: '16px', borderRadius: '14px' }}>
            <span style={{ fontSize: '13px' }}>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              style={{
                background: 'none',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '13px',
                marginLeft: '8px',
              }}
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* ==================== VISTA: OTP (REGISTRO O RESET) ==================== */}
          {isOtpMode ? (
            <div>
              <p style={{ fontSize: '13.5px', color: 'var(--gray-300)', textAlign: 'center', marginBottom: '16px', lineHeight: 1.4 }}>
                Ingresa el código PIN que enviamos a{' '}
                <strong style={{ color: 'var(--gold)' }}>{formData.email}</strong>
              </p>

              {/* Casillas de dígitos */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '6px',
                  marginBottom: '18px',
                  flexWrap: 'nowrap',
                }}
                onPaste={handleOtpPaste}
              >
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => (otpInputsRef.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    style={{
                      width: '38px',
                      height: '48px',
                      fontSize: '20px',
                      fontWeight: 700,
                      textAlign: 'center',
                      background: 'var(--gray-900)',
                      border: digit ? '1.5px solid var(--gold)' : '1px solid var(--card-border)',
                      borderRadius: '12px',
                      color: 'var(--white)',
                      outline: 'none',
                      transition: 'border-color 0.2s',
                    }}
                    autoFocus={idx === 0}
                  />
                ))}
              </div>

              {/* Campos de nueva contraseña si es recuperación */}
              {mode === 'verify_reset_otp' && (
                <div className="ios-login-group" style={{ marginTop: '14px' }}>
                  <div className="ios-login-row">
                    <label className="ios-login-label">Nueva contraseña</label>
                    <input
                      type="password"
                      name="new_password"
                      value={formData.new_password}
                      onChange={handleChange}
                      className="ios-login-input"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="ios-login-row">
                    <label className="ios-login-label">Confirmar nueva contraseña</label>
                    <input
                      type="password"
                      name="confirm_new_password"
                      value={formData.confirm_new_password}
                      onChange={handleChange}
                      className="ios-login-input"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Botón Reenviar Código */}
              <div style={{ textAlign: 'center', marginTop: '14px', marginBottom: '4px' }}>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendTimer > 0 || loading}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: resendTimer > 0 ? 'var(--gray-500)' : 'var(--gold)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: resendTimer > 0 ? 'default' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                  {resendTimer > 0
                    ? `Reenviar código en ${resendTimer}s`
                    : '¿No recibiste el código? Reenviar'}
                </button>
              </div>
            </div>
          ) : (
            /* ==================== VISTA: FORMULARIO INSET GROUPED iOS ==================== */
            <div>
              <div className="ios-login-group">
                <div className="ios-login-row">
                  <label className="ios-login-label">Correo electrónico</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="ios-login-input"
                    placeholder="nombre@ejemplo.com"
                    autoComplete="email"
                    required
                  />
                </div>

                {mode === 'register' && (
                  <div className="ios-login-row">
                    <label className="ios-login-label">Nombre completo</label>
                    <input
                      type="text"
                      name="full_name"
                      value={formData.full_name}
                      onChange={handleChange}
                      className="ios-login-input"
                      placeholder="Tu nombre"
                    />
                  </div>
                )}

                {mode !== 'forgot' && (
                  <div className="ios-login-row" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <label className="ios-login-label">Contraseña</label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className="ios-login-input"
                        placeholder="••••••••"
                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--gray-400)',
                        cursor: 'pointer',
                        padding: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                )}

                {mode === 'register' && (
                  <div className="ios-login-row">
                    <label className="ios-login-label">Confirmar contraseña</label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirm_password"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      className="ios-login-input"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                )}
              </div>

              {mode === 'register' &&
                formData.confirm_password &&
                formData.password !== formData.confirm_password && (
                  <p style={{ fontSize: '12px', color: 'var(--red)', marginTop: '8px', paddingLeft: '4px' }}>
                    Las contraseñas no coinciden
                  </p>
                )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn"
            style={{
              width: '100%',
              height: '50px',
              borderRadius: '14px',
              fontSize: '15.5px',
              fontWeight: 600,
              letterSpacing: '-0.2px',
              marginTop: '2px',
            }}
          >
            {loading ? (
              <Loader2 style={{ width: '18px', height: '18px', animation: 'spin 1s linear infinite' }} />
            ) : mode === 'verify_signup_otp' ? (
              'Verificar y activar cuenta'
            ) : mode === 'verify_reset_otp' ? (
              'Guardar nueva contraseña'
            ) : mode === 'login' ? (
              'Iniciar sesión'
            ) : mode === 'register' ? (
              'Crear cuenta'
            ) : (
              'Enviar código PIN'
            )}
          </button>
        </form>

        {/* Link Olvidaste Contraseña */}
        {isLogin && (
          <div style={{ textAlign: 'center', marginTop: '18px' }}>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold)',
                fontSize: '13.5px',
                fontWeight: 500,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        )}

        {/* Switch Login / Registro */}
        {!isOtpMode && mode !== 'forgot' && (
          <p
            style={{
              textAlign: 'center',
              marginTop: '16px',
              fontSize: '13.5px',
              color: 'var(--gray-400)',
            }}
          >
            {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
            <button
              type="button"
              onClick={() => switchMode(isLogin ? 'register' : 'login')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold)',
                fontSize: '13.5px',
                cursor: 'pointer',
                padding: 0,
                fontWeight: 600,
              }}
            >
              {isLogin ? 'Regístrate' : 'Inicia sesión'}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
