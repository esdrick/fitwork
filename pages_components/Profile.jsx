'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { supabase } from '@/lib/supabase/client'
import { bodyWeightService } from '@/services/nutrition'
import BottomSheet from '@/components/BottomSheet'
import {
  ArrowLeft, Lock, Loader2,
  CheckCircle2, LogOut, Sun, Moon, ChevronRight,
  Eye, EyeOff, Edit2, Trash2, AlertTriangle
} from 'lucide-react'

function InfoRow({ label, value }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '18px 0', borderBottom: '1px solid var(--separator)',
    }}>
      <span style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {label}
      </span>
      <span style={{ fontSize: '14.5px', color: value ? 'var(--white)' : 'var(--gray-600)', fontWeight: 500 }}>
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
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '14px', background: 'color-mix(in srgb, var(--red) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--red) 25%, transparent)', borderRadius: 'var(--radius-sm)' }}>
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

      <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
        <button type="button" className="nrc-pill-btn secondary" style={{ flex: 0.8, justifyContent: 'center' }} onClick={onClose}>
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!canSubmit || loading}
          className="nrc-pill-btn"
          style={{
            flex: 1.4, justifyContent: 'center',
            background: canSubmit ? 'color-mix(in srgb, var(--red) 15%, transparent)' : 'var(--gray-800)',
            color: canSubmit ? 'var(--red)' : 'var(--gray-600)',
            border: `1px solid ${canSubmit ? 'color-mix(in srgb, var(--red) 40%, transparent)' : 'var(--gray-700)'}`,
            cursor: canSubmit ? 'pointer' : 'not-allowed',
          }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Eliminar mi cuenta
        </button>
      </div>
    </form>
  )
}

function SectionLabel({ children }) {
  return (
    <p style={{
      fontSize: '12px', fontWeight: 600, color: 'var(--gray-400)',
      textTransform: 'uppercase', letterSpacing: '0.04em',
      margin: '0 0 8px 6px',
    }}>
      {children}
    </p>
  )
}

function EditableRow({ label, note, children }) {
  return (
    <div className="settings-row" style={{ borderBottom: '1px solid var(--card-border)', padding: '14px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <span style={{ fontSize: '14.5px', fontWeight: 500, color: 'var(--white)', flexShrink: 0 }}>{label}</span>
        {children}
      </div>
      {note && <p style={{ fontSize: '11.5px', color: 'var(--gray-500)', marginTop: '4px' }}>{note}</p>}
    </div>
  )
}

function ActionRow({ icon: Icon, label, onClick, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="settings-row"
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: '12px',
        padding: '14px 0', background: 'none', border: 'none',
        borderBottom: '1px solid var(--card-border)',
        cursor: 'pointer', textAlign: 'left',
      }}
    >
      <Icon size={18} strokeWidth={1.75} style={{ color: danger ? 'var(--red)' : 'var(--gold)', flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: '14.5px', fontWeight: 500, color: danger ? 'var(--red)' : 'var(--white)' }}>{label}</span>
      <ChevronRight size={16} style={{ color: 'var(--gray-500)', flexShrink: 0 }} />
    </button>
  )
}

function PasswordChangeForm({ user, onClose }) {
  const [passwordForm, setPasswordForm] = useState({
    current_password: '', new_password: '', confirm_password: '',
  })
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState(false)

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

      <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
        <button type="button" className="nrc-pill-btn secondary" style={{ flex: 0.8, justifyContent: 'center' }} onClick={onClose}>
          Cancelar
        </button>
        <button
          type="submit" className="nrc-pill-btn" style={{ flex: 1.4, justifyContent: 'center' }}
          disabled={savingPassword || !passwordForm.current_password || !passwordForm.new_password || passwordForm.new_password !== passwordForm.confirm_password}
        >
          {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
          Cambiar contraseña
        </button>
      </div>
    </form>
  )
}

function EditAccountView({ user, latestWeight, onClose, onSave, onDelete, onLogout }) {
  const initialForm = useMemo(() => ({
    username: user?.username || '',
    full_name: user?.full_name || '',
    age: user?.age || '',
    height_cm: user?.height_cm || '',
    weight_kg: latestWeight || user?.weight_kg || '',
  }), [user, latestWeight])

  const [editForm, setEditForm] = useState(initialForm)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false)
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false)

  const hasChanges = Object.keys(initialForm).some(
    key => String(editForm[key] ?? '') !== String(initialForm[key] ?? '')
  )

  const handleProfileSave = async () => {
    if (!hasChanges || savingProfile) return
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

  return (
    <>
      <div className="nrc-top-bar is-compact">
        <button onClick={() => onClose(false)} className="nrc-icon-btn" title="Volver">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="nrc-sticky-title">Editar cuenta</span>
        <button
          onClick={handleProfileSave}
          disabled={!hasChanges || savingProfile}
          style={{
            background: 'none', border: 'none', minWidth: 36,
            cursor: hasChanges ? 'pointer' : 'default',
            fontSize: '15px', fontWeight: 600,
            color: hasChanges ? 'var(--gold)' : 'var(--gray-600)',
            padding: '8px 2px', display: 'flex', alignItems: 'center', gap: '6px',
          }}
        >
          {savingProfile ? <Loader2 size={16} className="animate-spin" /> : 'Guardar'}
        </button>
      </div>

      <main className="main-container" style={{ paddingTop: 16, paddingBottom: 60 }}>
        <div className="bento-stack" style={{ gap: 18 }}>
        {profileError && (
          <div className="error" style={{ margin: 0 }}>
            <span>{profileError}</span>
            <button type="button" className="error-close" onClick={() => setProfileError('')}>✕</button>
          </div>
        )}

        <div>
          <SectionLabel>Perfil</SectionLabel>
          <div className="dash-section settings-group-card">
            <EditableRow
              label="Usuario"
              note={user?.username
                ? 'No se puede cambiar una vez establecido'
                : 'Solo letras, números y guiones bajos. No se podrá cambiar después.'}
            >
              {user?.username ? (
                <span style={{ fontSize: '14.5px', color: 'var(--gray-500)' }}>@{user.username}</span>
              ) : (
                <input
                  type="text" placeholder="elige_un_usuario" className="profile-edit-input"
                  style={{ flex: 1, minWidth: 0 }}
                  value={editForm.username}
                  onChange={e => setEditForm(p => ({ ...p, username: e.target.value.toLowerCase().replace(/\s/g, '_') }))}
                />
              )}
            </EditableRow>
            <EditableRow label="Nombre completo">
              <input
                type="text" placeholder="Tu nombre completo" className="profile-edit-input"
                style={{ flex: 1, minWidth: 0 }}
                value={editForm.full_name}
                onChange={e => setEditForm(p => ({ ...p, full_name: e.target.value }))}
              />
            </EditableRow>
          </div>
        </div>

        <div>
          <SectionLabel>Biometría</SectionLabel>
          <div className="dash-section settings-group-card">
            <EditableRow label="Edad">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <input
                  type="number" min={1} max={120} placeholder="—" className="profile-edit-input"
                  style={{ width: '44px' }}
                  value={editForm.age}
                  onChange={e => setEditForm(p => ({ ...p, age: e.target.value }))}
                />
                <span style={{ fontSize: '13px', color: 'var(--gray-500)' }}>años</span>
              </div>
            </EditableRow>
            <EditableRow label="Altura">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <input
                  type="number" min={50} max={250} placeholder="—" className="profile-edit-input"
                  style={{ width: '44px' }}
                  value={editForm.height_cm}
                  onChange={e => setEditForm(p => ({ ...p, height_cm: e.target.value }))}
                />
                <span style={{ fontSize: '13px', color: 'var(--gray-500)' }}>cm</span>
              </div>
            </EditableRow>
            <EditableRow label="Peso">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <input
                  type="number" step="0.1" min={20} max={300} placeholder="—" className="profile-edit-input"
                  style={{ width: '54px' }}
                  value={editForm.weight_kg}
                  onChange={e => setEditForm(p => ({ ...p, weight_kg: e.target.value }))}
                />
                <span style={{ fontSize: '13px', color: 'var(--gray-500)' }}>kg</span>
              </div>
            </EditableRow>
          </div>
        </div>

        <div>
          <SectionLabel>Seguridad</SectionLabel>
          <div className="dash-section settings-group-card">
            <ActionRow icon={Lock} label="Cambiar contraseña" onClick={() => setPasswordSheetOpen(true)} />
          </div>
        </div>

        <div>
          <SectionLabel>Cuenta</SectionLabel>
          <div className="dash-section settings-group-card">
            <ActionRow icon={LogOut} label="Cerrar sesión" onClick={onLogout} />
            <ActionRow icon={Trash2} label="Eliminar cuenta" danger onClick={() => setDeleteSheetOpen(true)} />
          </div>
        </div>
        </div>
      </main>

      <BottomSheet isOpen={passwordSheetOpen} onClose={() => setPasswordSheetOpen(false)} title="Cambiar contraseña">
        <PasswordChangeForm user={user} onClose={() => setPasswordSheetOpen(false)} />
      </BottomSheet>

      <BottomSheet isOpen={deleteSheetOpen} onClose={() => setDeleteSheetOpen(false)} title="Eliminar cuenta">
        <DeleteAccountSection email={user?.email} onDelete={onDelete} onClose={() => setDeleteSheetOpen(false)} />
      </BottomSheet>
    </>
  )
}

export default function Profile({ navigateTo, onLogout, previousPage, onEditViewChange }) {
  const { user, updateUser, deleteAccount } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [modalOpen, setModalOpen] = useState(false)

  // La vista de edición es un flujo de nivel 2: oculta el navbar inferior
  // mientras está activa para ganar espacio y evitar que tape el teclado.
  useEffect(() => {
    onEditViewChange?.(modalOpen)
  }, [modalOpen, onEditViewChange])
  useEffect(() => () => onEditViewChange?.(false), [])
  const [success, setSuccess] = useState(false)
  const [weightHistory, setWeightHistory] = useState([])
  const [, setWeightLoading] = useState(false)

  // iOS-style large title: "Perfil" starts big in the scrollable content;
  // past this threshold it's replaced by a small centered title in the
  // sticky top bar, same pattern as Dashboard/Routines.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const loadWeight = () => {
    setWeightLoading(true)
    bodyWeightService.getAll(365)
      .then(data => setWeightHistory(Array.isArray(data) ? data : []))
      .catch(() => setWeightHistory([]))
      .finally(() => setWeightLoading(false))
  }

  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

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

  const displayName = user?.full_name || user?.username || user?.email?.split('@')[0] || 'Atleta'
  const initials = (user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      {modalOpen ? (
        <EditAccountView user={user} latestWeight={latestWeight} onClose={handleClose} onSave={updateUser} onDelete={deleteAccount} onLogout={onLogout} />
      ) : (
        <>
          <div className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}>
              <button onClick={() => navigateTo(previousPage || 'dashboard')} className="nrc-icon-btn" title="Volver">
                <ArrowLeft size={20} strokeWidth={1.5} />
              </button>
              <span className="nrc-sticky-title">Perfil</span>
              <div className="nrc-top-bar-actions">
                <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
                  {theme === 'dark' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
                </button>
                <button onClick={onLogout} className="nrc-icon-btn" title="Cerrar sesión">
                  <LogOut size={20} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="nrc-large-title-block">
              <div className="nrc-large-title-row">
                <div>
                  <h1 className="nrc-page-title">Perfil</h1>
                  <p className="nrc-page-subtitle">Información de tu cuenta</p>
                </div>
              </div>
            </div>

            <main className="main-container" style={{ paddingBottom: '110px' }}>
              {success && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--green)', fontSize: '13px', padding: '8px 0 8px 10px', borderLeft: '2px solid var(--green)', marginBottom: '16px' }}>
                  <CheckCircle2 className="w-4 h-4" />
                  Cambios guardados correctamente
                </div>
              )}

              <div className="bento-stack">

                {/* Hero de perfil: avatar + identidad + editar */}
                <div className="dash-section">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div className="nrc-profile-avatar">{initials}</div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="nrc-profile-name">{displayName}</p>
                      <p className="nrc-profile-handle">
                        {user?.username ? `@${user.username}` : user?.email}
                      </p>
                      <p className="nrc-profile-member">
                        Miembro desde {user?.created_at
                          ? new Date(user.created_at).toLocaleDateString('es-MX', { year: 'numeric', month: 'long' })
                          : '—'}
                      </p>
                    </div>

                    <button onClick={() => setModalOpen(true)} className="nrc-profile-edit-btn">
                      <Edit2 size={14} />
                      Editar
                    </button>
                  </div>

                  <div className="nrc-profile-metrics">
                    {[
                      { label: 'Edad',   value: user?.age       ? `${user.age}a`        : null },
                      { label: 'Altura', value: user?.height_cm  ? `${user.height_cm} cm` : null },
                      { label: 'Peso',   value: latestWeight     ? `${latestWeight} kg`  : null },
                    ].map(({ label, value }) => (
                      <div key={label} className="nrc-profile-metric">
                        <p className="nrc-profile-metric-value">{value || '—'}</p>
                        <p className="nrc-profile-metric-label">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Info de cuenta, sin repetir las métricas físicas de arriba */}
                <div className="dash-section no-border">
                  <div className="card-title" style={{ marginBottom: '6px' }}>
                    Información de cuenta
                  </div>
                  <InfoRow label="Usuario"         value={user?.username ? `@${user.username}` : null} />
                  <InfoRow label="Nombre completo" value={user?.full_name} />
                  <InfoRow label="Correo"          value={user?.email} />
                </div>

              </div>
            </main>
        </>
      )}
    </div>
  )
}
