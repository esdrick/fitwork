'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { supabase } from '@/lib/supabase/client'
import { bodyWeightService } from '@/services/nutrition'
import {
  ArrowLeft, User, Mail, Lock, Save, Loader2,
  CheckCircle2, LogOut, Sun, Moon, Dumbbell,
  Eye, EyeOff, Edit2, X, Trash2, AlertTriangle
} from 'lucide-react'

function InfoRow({ label, value }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '14px 0', borderBottom: '1px solid var(--gray-800)',
    }}>
      <span style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {label}
      </span>
      <span style={{ fontSize: '14px', color: value ? 'var(--white)' : 'var(--gray-600)', fontWeight: 500 }}>
        {value || '—'}
      </span>
    </div>
  )
}

function DeleteAccountSection({ email, onDelete, onClose }) {
  const [confirmEmail, setConfirmEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const canSubmit = confirmEmail === email

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await onDelete()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Error al eliminar la cuenta')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '14px', background: 'rgba(231,76,60,0.08)', border: '1px solid rgba(231,76,60,0.25)', borderRadius: 'var(--radius-sm)' }}>
        <AlertTriangle className="w-5 h-5" style={{ color: 'var(--red)', flexShrink: 0, marginTop: '1px' }} />
        <p style={{ fontSize: '13px', color: 'var(--gray-300)', lineHeight: 1.5 }}>
          Esta acción es <strong style={{ color: 'var(--white)' }}>irreversible</strong>. Se eliminarán todos tus entrenamientos, rutinas, datos de nutrición y tu cuenta.
        </p>
      </div>

      <div>
        <label className="label">Escribe tu email para confirmar</label>
        <input
          type="email" className="input" placeholder={email} autoComplete="off"
          value={confirmEmail}
          onChange={e => setConfirmEmail(e.target.value)}
        />
        <p style={{ fontSize: '11px', color: 'var(--gray-600)', marginTop: '3px' }}>
          Escribe exactamente: <strong style={{ color: 'var(--gray-400)' }}>{email}</strong>
        </p>
      </div>

      {error && (
        <div className="error" style={{ margin: 0 }}>
          <span>{error}</span>
          <button type="button" className="error-close" onClick={() => setError('')}>✕</button>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
        <button
          type="submit"
          disabled={!canSubmit || loading}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            padding: '10px', borderRadius: 'var(--radius-sm)',
            background: canSubmit ? 'rgba(231,76,60,0.15)' : 'var(--gray-800)',
            color: canSubmit ? 'var(--red)' : 'var(--gray-600)',
            border: `1px solid ${canSubmit ? 'rgba(231,76,60,0.4)' : 'var(--gray-700)'}`,
            cursor: canSubmit ? 'pointer' : 'not-allowed',
            fontSize: '13px', fontWeight: 500, transition: 'all var(--transition)',
          }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Eliminar mi cuenta
        </button>
        <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  )
}

function EditModal({ user, latestWeight, onClose, onSave, onDelete }) {
  const [tab, setTab] = useState('perfil')

  const [editForm, setEditForm] = useState({
    username: user?.username || '',
    full_name: user?.full_name || '',
    age: user?.age || '',
    height_cm: user?.height_cm || '',
    weight_kg: latestWeight || user?.weight_kg || '',
  })
  const [passwordForm, setPasswordForm] = useState({
    current_password: '', new_password: '', confirm_password: '',
  })
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState(false)

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setProfileError('')
    setSavingProfile(true)
    try {
      const parsedWeight = editForm.weight_kg ? parseFloat(editForm.weight_kg) : null

      await onSave({
        username: editForm.username || null,
        full_name: editForm.full_name || null,
        age: editForm.age ? parseInt(editForm.age) : null,
        height_cm: editForm.height_cm ? parseInt(editForm.height_cm) : null,
        weight_kg: parsedWeight,
      })

      // Si ingresó o actualizó su peso, registrarlo también en la tabla de historial de nutrición
      if (parsedWeight && parsedWeight > 0) {
        await bodyWeightService.create({
          weight_kg: parsedWeight,
          date: new Date().toISOString().split('T')[0],
          notes: 'Actualizado desde el perfil',
        }).catch(err => console.warn('bodyWeightService.create sync warning:', err?.message))
      }

      onClose(true)
    } catch (err) {
      setProfileError(err?.response?.data?.detail || 'Error al guardar los datos')
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordSave = async (e) => {
    e.preventDefault()
    setPasswordError('')
    setPasswordSuccess(false)
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('Las contraseñas no coinciden')
      return
    }
    if (passwordForm.new_password.length < 6) {
      setPasswordError('La contraseña debe tener al menos 6 caracteres')
      return
    }
    setSavingPassword(true)
    try {
      // Verificar contraseña actual
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: passwordForm.current_password,
      })
      if (signInError) throw new Error('La contraseña actual es incorrecta')
      // Actualizar a la nueva
      const { error } = await supabase.auth.updateUser({ password: passwordForm.new_password })
      if (error) throw new Error(error.message)
      setPasswordSuccess(true)
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' })
    } catch (err) {
      setPasswordError(err.message || 'Error al cambiar la contraseña')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose(false)}>
      <div className="modal" style={{ maxWidth: '440px' }}>
        {/* Header */}
        <div className="modal-header">
          <span className="modal-title">EDITAR CUENTA</span>
          <button onClick={() => onClose(false)} className="action-icon">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', borderBottom: '1px solid var(--gray-800)', paddingBottom: '0' }}>
          {[
            { id: 'perfil', label: 'Perfil', icon: <User className="w-4 h-4" /> },
            { id: 'seguridad', label: 'Seguridad', icon: <Lock className="w-4 h-4" /> },
            { id: 'cuenta', label: 'Cuenta', icon: <AlertTriangle className="w-4 h-4" /> },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '8px 16px', background: 'none', border: 'none',
                borderBottom: tab === t.id ? `2px solid ${t.id === 'cuenta' ? 'var(--red)' : 'var(--gold)'}` : '2px solid transparent',
                color: tab === t.id ? (t.id === 'cuenta' ? 'var(--red)' : 'var(--gold)') : 'var(--gray-400)',
                cursor: 'pointer', fontSize: '13px', fontWeight: 500,
                textTransform: 'uppercase', letterSpacing: '0.5px',
                marginBottom: '-1px', transition: 'color 150ms',
              }}
            >
              {t.icon}{t.label}
            </button>
          ))}
        </div>

        {/* ── TAB: PERFIL ── */}
        {tab === 'perfil' && (
          <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label className="label">Usuario</label>
              {user?.username ? (
                <>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    padding: '10px 12px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--gray-700)', background: 'var(--gray-800)', opacity: 0.5,
                  }}>
                    <User className="w-4 h-4" style={{ color: 'var(--gray-400)' }} />
                    <span style={{ fontSize: '14px', color: 'var(--gray-300)' }}>@{user.username}</span>
                  </div>
                  <p style={{ fontSize: '11px', color: 'var(--gray-600)', marginTop: '3px' }}>El usuario no se puede cambiar una vez establecido</p>
                </>
              ) : (
                <>
                  <input
                    type="text" className="input" placeholder="elige_un_usuario"
                    value={editForm.username}
                    onChange={e => setEditForm(p => ({ ...p, username: e.target.value.toLowerCase().replace(/\s/g, '_') }))}
                  />
                  <p style={{ fontSize: '11px', color: 'var(--gray-600)', marginTop: '3px' }}>Solo letras, números y guiones bajos. No se podrá cambiar después.</p>
                </>
              )}
            </div>

            <div>
              <label className="label">Nombre completo</label>
              <input
                type="text" className="input" placeholder="Tu nombre completo"
                value={editForm.full_name}
                onChange={e => setEditForm(p => ({ ...p, full_name: e.target.value }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
              <div>
                <label className="label">Edad</label>
                <input
                  type="number" className="input" placeholder="años" min={1} max={120}
                  value={editForm.age}
                  onChange={e => setEditForm(p => ({ ...p, age: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Altura (cm)</label>
                <input
                  type="number" className="input" placeholder="cm" min={50} max={250}
                  value={editForm.height_cm}
                  onChange={e => setEditForm(p => ({ ...p, height_cm: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Peso (kg)</label>
                <input
                  type="number" step="0.1" className="input" placeholder="kg" min={20} max={300}
                  value={editForm.weight_kg}
                  onChange={e => setEditForm(p => ({ ...p, weight_kg: e.target.value }))}
                />
              </div>
            </div>

            {profileError && (
              <div className="error" style={{ margin: 0 }}>
                <span>{profileError}</span>
                <button type="button" className="error-close" onClick={() => setProfileError('')}>✕</button>
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
              <button type="submit" className="btn" style={{ flex: 1 }} disabled={savingProfile}>
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Guardar cambios
              </button>
              <button type="button" className="btn-secondary" onClick={() => onClose(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* ── TAB: SEGURIDAD ── */}
        {tab === 'seguridad' && (
          <form onSubmit={handlePasswordSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label className="label">Contraseña actual</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrentPw ? 'text' : 'password'} className="input"
                  placeholder="Tu contraseña actual"
                  value={passwordForm.current_password}
                  onChange={e => setPasswordForm(p => ({ ...p, current_password: e.target.value }))}
                  required style={{ paddingRight: '40px' }}
                />
                <button type="button" onClick={() => setShowCurrentPw(v => !v)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer' }}>
                  {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label">Nueva contraseña</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPw ? 'text' : 'password'} className="input"
                  placeholder="Mínimo 6 caracteres"
                  value={passwordForm.new_password}
                  onChange={e => setPasswordForm(p => ({ ...p, new_password: e.target.value }))}
                  required style={{ paddingRight: '40px' }}
                />
                <button type="button" onClick={() => setShowNewPw(v => !v)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer' }}>
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label">Confirmar nueva contraseña</label>
              <input
                type="password" className="input" placeholder="Repite la nueva contraseña"
                value={passwordForm.confirm_password}
                onChange={e => setPasswordForm(p => ({ ...p, confirm_password: e.target.value }))}
                required
              />
              {passwordForm.confirm_password && passwordForm.new_password !== passwordForm.confirm_password && (
                <p style={{ fontSize: '11px', color: 'var(--red)', marginTop: '4px' }}>Las contraseñas no coinciden</p>
              )}
            </div>

            {passwordSuccess && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--green)', fontSize: '13px', padding: '10px 14px', background: 'rgba(39,174,96,0.1)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(39,174,96,0.3)' }}>
                <CheckCircle2 className="w-4 h-4" />
                Contraseña actualizada correctamente
              </div>
            )}

            {passwordError && (
              <div className="error" style={{ margin: 0 }}>
                <span>{passwordError}</span>
                <button type="button" className="error-close" onClick={() => setPasswordError('')}>✕</button>
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
              <button
                type="submit" className="btn" style={{ flex: 1 }}
                disabled={savingPassword || !passwordForm.current_password || !passwordForm.new_password || passwordForm.new_password !== passwordForm.confirm_password}
              >
                {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                Cambiar contraseña
              </button>
              <button type="button" className="btn-secondary" onClick={() => onClose(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* ── TAB: CUENTA ── */}
        {tab === 'cuenta' && (
          <DeleteAccountSection email={user?.email} onDelete={onDelete} onClose={() => onClose(false)} />
        )}
      </div>
    </div>
  )
}

export default function Profile({ navigateTo, onLogout, previousPage }) {
  const { user, updateUser, deleteAccount } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [modalOpen, setModalOpen] = useState(false)
  const [success, setSuccess] = useState(false)
  const [weightHistory, setWeightHistory] = useState([])
  const [, setWeightLoading] = useState(false)

  const loadWeight = () => {
    setWeightLoading(true)
    bodyWeightService.getAll(365)
      .then(data => setWeightHistory(Array.isArray(data) ? data : []))
      .catch(() => setWeightHistory([]))
      .finally(() => setWeightLoading(false))
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const resetScroll = () => {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
    resetScroll()
    const raf = requestAnimationFrame(resetScroll)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    loadWeight()
  }, [])

  const handleClose = (saved) => {
    setModalOpen(false)
    if (saved) {
      setSuccess(true)
      loadWeight()
      setTimeout(() => setSuccess(false), 3000)
    }
  }

  // Si el usuario tiene peso en su perfil o en el historial de nutrición
  const latestWeight = (() => {
    if (Array.isArray(weightHistory) && weightHistory.length > 0) {
      // Ordenar por fecha descendente por si el backend devuelve ascendente o descendente
      const sorted = [...weightHistory].sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at))
      if (sorted[0]?.weight_kg) return sorted[0].weight_kg
    }
    if (user?.weight_kg) return user.weight_kg
    return null
  })()

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button onClick={() => navigateTo(previousPage || 'dashboard')} className="icon-btn" title="Volver">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
        </div>
        <div className="app-header-actions">
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesion">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="main-container">
        <button className="back-btn" onClick={() => navigateTo('dashboard')}>
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <p className="dash-eyebrow">CUENTA</p>
            <h1 className="page-title" style={{ marginBottom: '2px' }}>Mi Perfil</h1>
            <p className="page-subtitle">Información de tu cuenta</p>
          </div>
          <button onClick={() => setModalOpen(true)} className="btn btn-secondary btn-sm" style={{ borderRadius: '999px', padding: '7px 14px' }}>
            <Edit2 className="w-4 h-4" />
            Editar
          </button>
        </div>

        {success && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--green)', fontSize: '13px', padding: '8px 0 8px 10px', borderLeft: '2px solid var(--green)', marginBottom: '12px' }}>
            <CheckCircle2 className="w-4 h-4" />
            Cambios guardados correctamente
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>

          {/* Bloque de identidad plano */}
          <div className="dash-section" style={{ paddingTop: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                background: 'var(--surface-subtle)', border: '1.5px solid var(--gold)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <User className="w-7 h-7" style={{ color: 'var(--gold)' }} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontFamily: 'var(--font-display)', fontSize: '24px', fontWeight: 800, letterSpacing: '-0.3px', color: 'var(--white)', lineHeight: 1.15, wordBreak: 'break-word' }}>
                  {user?.full_name || user?.username || user?.email?.split('@')[0]}
                </p>
                <p style={{ fontSize: '13.5px', color: 'var(--gray-400)', marginTop: '4px' }}>
                  {user?.username ? `@${user.username}` : user?.email}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--gray-500)', marginTop: '3px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Miembro desde {user?.created_at
                    ? new Date(user.created_at).toLocaleDateString('es-MX', { year: 'numeric', month: 'long' })
                    : '—'}
                </p>
              </div>
            </div>

            <div className="training-kpi-strip" style={{ borderTop: '1px solid var(--card-border)', borderBottom: 'none' }}>
              {[
                { label: 'Edad',   value: user?.age       ? `${user.age}a`        : null },
                { label: 'Altura', value: user?.height_cm  ? `${user.height_cm} cm` : null },
                { label: 'Peso',   value: latestWeight     ? `${latestWeight} kg`  : null },
              ].map(({ label, value }) => (
                <div key={label} className="training-kpi-item" style={{ textAlign: 'center', paddingBottom: '4px' }}>
                  <p style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: value ? 'var(--gold)' : 'var(--gray-500)', lineHeight: 1.1 }}>
                    {value || '—'}
                  </p>
                  <p style={{ fontSize: '10.5px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px' }}>
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Info detallada */}
          <div className="dash-section no-border">
            <div className="card-title" style={{ marginBottom: '6px' }}>
              <User className="w-4 h-4" />
              INFORMACIÓN
            </div>
            <InfoRow label="Usuario"         value={user?.username ? `@${user.username}` : null} />
            <InfoRow label="Nombre completo" value={user?.full_name} />
            <InfoRow label="Correo"          value={user?.email} />
            <InfoRow label="Edad"            value={user?.age ? `${user.age} años` : null} />
            <InfoRow label="Altura"          value={user?.height_cm ? `${user.height_cm} cm` : null} />
            <InfoRow label="Peso corporal"   value={latestWeight ? `${latestWeight} kg` : null} />
          </div>

        </div>
      </main>

      {modalOpen && (
        <EditModal user={user} latestWeight={latestWeight} onClose={handleClose} onSave={updateUser} onDelete={deleteAccount} />
      )}
    </div>
  )
}
