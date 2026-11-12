'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { bodyWeightService, nutritionGoalsService } from '../services/nutrition'
import api from '../services/api'
import { Dumbbell, ChevronRight, User, Scale, Target, CheckCircle2, Loader2 } from 'lucide-react'

const STEPS = [
  { id: 'perfil',  label: 'Tu perfil',  icon: User   },
  { id: 'cuerpo',  label: 'Tu cuerpo',  icon: Scale  },
  { id: 'metas',   label: 'Tus metas',  icon: Target },
]

function StepDots({ current }) {
  return (
    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '32px' }}>
      {STEPS.map((s, i) => (
        <div
          key={s.id}
          style={{
            width: i === current ? '24px' : '8px',
            height: '8px',
            borderRadius: '4px',
            background: i <= current ? 'var(--gold)' : 'var(--gray-700)',
            transition: 'all 300ms ease',
          }}
        />
      ))}
    </div>
  )
}

export default function Onboarding() {
  const { user, completeOnboarding } = useAuth()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [usernameError, setUsernameError] = useState('')
  const [usernameStatus, setUsernameStatus] = useState(null) // null | 'checking' | 'available' | 'taken'
  const debounceRef = useRef(null)

  const [perfil, setPerfil] = useState({
    username: user?.username || '',
    full_name: user?.full_name || '',
  })
  const [cuerpo, setCuerpo] = useState({
    age: user?.age || '',
    height_cm: user?.height_cm || '',
    weight_kg: '',
  })
  const [metas, setMetas] = useState({
    calories_goal: 2000,
    protein_goal: 150,
    carbs_goal: 250,
    fat_goal: 65,
  })

  const handleUsernameChange = (value) => {
    const clean = value.toLowerCase().replace(/\s/g, '_')
    setPerfil(p => ({ ...p, username: clean }))
    setUsernameError('')
    setUsernameStatus(null)
    if (!clean) return
    setUsernameStatus('checking')
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await api.get(`/auth/check-username?username=${encodeURIComponent(clean)}`)
        setUsernameStatus(data.available ? 'available' : 'taken')
        if (!data.available) setUsernameError('Ese nombre de usuario ya está en uso')
      } catch {
        setUsernameStatus(null)
      }
    }, 400)
  }

  const handleFinish = async () => {
    setSaving(true)
    try {
      // Guardar peso inicial si se ingresó
      if (cuerpo.weight_kg) {
        await bodyWeightService.create({
          weight_kg: parseFloat(cuerpo.weight_kg),
          date: new Date().toISOString().split('T')[0],
        })
      }

      // Guardar metas de nutrición
      await nutritionGoalsService.updateGoals(metas)

      // Marcar onboarding completo + guardar perfil
      await completeOnboarding({
        username: perfil.username || null,
        full_name: perfil.full_name || null,
        age: cuerpo.age ? parseInt(cuerpo.age) : null,
        height_cm: cuerpo.height_cm ? parseInt(cuerpo.height_cm) : null,
      })
    } catch (err) {
      const detail = err?.response?.data?.detail || ''
      if (detail.includes('usuario')) {
        setUsernameError(detail)
        setStep(0)
        setSaving(false)
        return
      }
      // Si falla por otra razón, al menos marcamos onboarding completo
      await completeOnboarding({}).catch(() => {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at top, rgba(var(--gold-rgb), 0.06) 0%, var(--black) 65%)',
      padding: '24px 20px',
    }}>
      {/* Logo */}
      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: '56px', height: '56px', borderRadius: '50%',
          background: 'rgba(var(--gold-rgb), 0.12)', border: '1px solid rgba(var(--gold-rgb), 0.25)',
          marginBottom: '12px',
        }}>
          <Dumbbell style={{ width: '24px', height: '24px', color: 'var(--gold)' }} />
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', letterSpacing: '4px', color: 'var(--white)' }}>
          FITWORK
        </div>
      </div>

      <div className="card" style={{ width: '100%', maxWidth: '460px' }}>
        <StepDots current={step} />

        {/* ── PASO 0: PERFIL ── */}
        {step === 0 && (
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', letterSpacing: '2px', color: 'var(--white)', marginBottom: '6px' }}>
              BIENVENIDO
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '28px', lineHeight: 1.5 }}>
              Vamos a configurar tu perfil en 3 pasos. Puedes saltarte lo que quieras y cambiarlo después.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="label">Nombre de usuario</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="ej: juan_fit"
                    value={perfil.username}
                    onChange={e => handleUsernameChange(e.target.value)}
                    style={{
                      paddingRight: '32px',
                      borderColor: usernameStatus === 'taken' ? 'var(--red)'
                        : usernameStatus === 'available' ? 'var(--green)'
                        : undefined,
                    }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '14px' }}>
                    {usernameStatus === 'checking' && <Loader2 style={{ width: '14px', height: '14px', color: 'var(--gray-400)', animation: 'spin 1s linear infinite' }} />}
                    {usernameStatus === 'available' && '✓'}
                    {usernameStatus === 'taken' && '✕'}
                  </span>
                </div>
                {usernameStatus === 'taken'
                  ? <p style={{ fontSize: '11px', color: 'var(--red)', marginTop: '3px' }}>Ese nombre de usuario ya está en uso</p>
                  : usernameStatus === 'available'
                  ? <p style={{ fontSize: '11px', color: 'var(--green)', marginTop: '3px' }}>¡Disponible!</p>
                  : <p style={{ fontSize: '11px', color: 'var(--gray-600)', marginTop: '3px' }}>Solo letras, números y guiones bajos. No se podrá cambiar después.</p>
                }
              </div>
              <div>
                <label className="label">¿Cómo te llamamos?</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Tu nombre o apodo"
                  value={perfil.full_name}
                  onChange={e => setPerfil(p => ({ ...p, full_name: e.target.value }))}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '28px' }}>
              <button
                onClick={() => setStep(1)}
                className="btn"
                style={{ flex: 1 }}
                disabled={usernameStatus === 'taken' || usernameStatus === 'checking'}
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
              <button onClick={() => setStep(1)} className="btn-secondary" style={{ fontSize: '12px', padding: '0 14px' }}>
                Saltar
              </button>
            </div>
            <button
              onClick={handleFinish}
              disabled={saving}
              style={{ width: '100%', marginTop: '12px', background: 'none', border: 'none', color: 'var(--gray-600)', fontSize: '12px', cursor: 'pointer', padding: '4px' }}
            >
              Saltar toda la configuración e ir al dashboard →
            </button>
          </div>
        )}

        {/* ── PASO 1: CUERPO ── */}
        {step === 1 && (
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', letterSpacing: '2px', color: 'var(--white)', marginBottom: '6px' }}>
              TU CUERPO
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '28px', lineHeight: 1.5 }}>
              Estos datos ayudan a calcular tus métricas y seguir tu progreso.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="label">Edad</label>
                  <input
                    type="number"
                    className="input"
                    placeholder="años"
                    min={1} max={120}
                    value={cuerpo.age}
                    onChange={e => setCuerpo(p => ({ ...p, age: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Altura (cm)</label>
                  <input
                    type="number"
                    className="input"
                    placeholder="cm"
                    min={50} max={250}
                    value={cuerpo.height_cm}
                    onChange={e => setCuerpo(p => ({ ...p, height_cm: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="label">Peso actual (kg)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="kg"
                  step="0.1" min={20} max={300}
                  value={cuerpo.weight_kg}
                  onChange={e => setCuerpo(p => ({ ...p, weight_kg: e.target.value }))}
                />
                <p style={{ fontSize: '11px', color: 'var(--gray-600)', marginTop: '3px' }}>
                  Se usará como punto de partida en tu historial de peso
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '28px' }}>
              <button onClick={() => setStep(2)} className="btn" style={{ flex: 1 }}>
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
              <button onClick={() => setStep(2)} className="btn-secondary" style={{ fontSize: '12px', padding: '0 14px' }}>
                Saltar
              </button>
            </div>
          </div>
        )}

        {/* ── PASO 2: METAS ── */}
        {step === 2 && (
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', letterSpacing: '2px', color: 'var(--white)', marginBottom: '6px' }}>
              TUS METAS
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '28px', lineHeight: 1.5 }}>
              Objetivos diarios de nutrición. Los valores por defecto son un buen punto de partida.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="label">Calorías (kcal)</label>
                  <input
                    type="number"
                    className="input"
                    min={800} max={6000} step={50}
                    value={metas.calories_goal}
                    onChange={e => setMetas(p => ({ ...p, calories_goal: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <label className="label">Proteína (g)</label>
                  <input
                    type="number"
                    className="input"
                    min={0} max={500} step={5}
                    value={metas.protein_goal}
                    onChange={e => setMetas(p => ({ ...p, protein_goal: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <label className="label">Carbs (g)</label>
                  <input
                    type="number"
                    className="input"
                    min={0} max={1000} step={5}
                    value={metas.carbs_goal}
                    onChange={e => setMetas(p => ({ ...p, carbs_goal: parseInt(e.target.value) || 0 }))}
                  />
                </div>
                <div>
                  <label className="label">Grasa (g)</label>
                  <input
                    type="number"
                    className="input"
                    min={0} max={500} step={5}
                    value={metas.fat_goal}
                    onChange={e => setMetas(p => ({ ...p, fat_goal: parseInt(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleFinish}
              disabled={saving}
              className="btn"
              style={{ width: '100%', marginTop: '28px' }}
            >
              {saving
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <CheckCircle2 className="w-4 h-4" />
              }
              {saving ? 'Guardando...' : '¡Empecemos!'}
            </button>
          </div>
        )}
      </div>

      {/* Paso actual */}
      <p style={{ fontSize: '12px', color: 'var(--gray-600)', marginTop: '20px' }}>
        Paso {step + 1} de {STEPS.length}
      </p>
    </div>
  )
}
