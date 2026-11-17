'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import {
  Dumbbell, Plus, Edit2, Trash2, Search, X, ExternalLink,
  Loader2, Video, ArrowLeft, LogOut, User, Sun, Moon, Info
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { cacheSet, cacheGet } from '@/services/dataCache'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'

export default function Exercises({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const [exercises, setExercises] = useState(() => cacheGet('exercises') || [])
  const [loading, setLoading] = useState(() => !cacheGet('exercises'))
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingExercise, setEditingExercise] = useState(null)
  const [detailExercise, setDetailExercise] = useState(null)
  const [formData, setFormData] = useState({ name: '', muscle_group: '', description: '', youtube_video_id: '' })
  const [saving, setSaving] = useState(false)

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

  useEffect(() => { loadExercises() }, [])

  const loadExercises = async (forceSpinner = false) => {
    const cached = cacheGet('exercises')
    if (cached) setExercises(cached)
    if (forceSpinner || !cached) {
      setLoading(true)
    }
    try {
      const data = await exerciseService.getAll()
      setExercises(data)
      cacheSet('exercises', data)
    } catch (err) {
      if (cached) setExercises(cached)
      else setError('Error al cargar ejercicios')
    } finally {
      setLoading(false)
    }
  }

  const filteredExercises = exercises.filter(ex => {
    const name = String(ex.name ?? '').toLowerCase()
    const matchesSearch = name.includes(searchTerm.toLowerCase())
    const matchesGroup = selectedGroup === '' || ex.muscle_group === selectedGroup
    return matchesSearch && matchesGroup
  })

  const openCreateModal = () => {
    setEditingExercise(null)
    setFormData({ name: '', muscle_group: MUSCLE_GROUPS[0], description: '', youtube_video_id: '' })
    setIsModalOpen(true)
  }

  const openEditModal = (exercise) => {
    setEditingExercise(exercise)
    setFormData({
      name: exercise.name,
      muscle_group: exercise.muscle_group,
      description: exercise.description || '',
      youtube_video_id: exercise.youtube_video_id || '',
    })
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingExercise(null)
    setFormData({ name: '', muscle_group: '', description: '', youtube_video_id: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editingExercise) {
        await exerciseService.update(editingExercise.id, formData)
      } else {
        await exerciseService.create(formData)
      }
      await loadExercises()
      closeModal()
    } catch (err) {
      if (err.queued) { closeModal() }
      else { setError(err.response?.data?.detail || 'Error al guardar ejercicio') }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar este ejercicio?')) return
    if (!navigator.onLine) { setError('Sin conexión — no se puede eliminar ahora'); return }
    try {
      await exerciseService.delete(id)
      await loadExercises()
    } catch (err) {
      setError('Error al eliminar ejercicio')
    }
  }

  const getYoutubeSearchUrl = (name) => {
    const query = encodeURIComponent(`${name} ejercicio gym tecnica`)
    return `https://www.youtube.com/results?search_query=${query}`
  }

  const { theme, toggleTheme } = useTheme()
  const groupCount = (group) => exercises.filter(ex => ex.muscle_group === group).length

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button onClick={() => navigateTo('dashboard')} className="icon-btn">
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
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{(user?.full_name || user?.username || 'Atleta').split(' ')[0]}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="main-container">
        {/* Page header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <p className="dash-eyebrow">BIBLIOTECA</p>
            <h1 className="page-title" style={{ marginBottom: '2px' }}>Mis Ejercicios</h1>
            <p className="page-subtitle">{exercises.length} ejercicios disponibles</p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn btn-sm"
            style={{ borderRadius: '999px', padding: '8px 14px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus className="w-4 h-4" />
            Nuevo
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '12px' }}>
          <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', width: '15px', height: '15px' }} />
          <input
            type="text"
            placeholder="Buscar ejercicio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
            style={{ paddingLeft: '38px', background: 'transparent', borderColor: 'var(--card-border-hover)' }}
          />
        </div>

        {/* Muscle group filter tabs (underlined, scrollable) */}
        <div className="dash-tabs" style={{ overflowX: 'auto', flexWrap: 'nowrap', scrollbarWidth: 'none', marginBottom: '8px', gap: '16px' }}>
          <button
            type="button"
            onClick={() => setSelectedGroup('')}
            className={`dash-tab-btn${selectedGroup === '' ? ' active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            Todos ({exercises.length})
          </button>
          {MUSCLE_GROUPS.filter(g => groupCount(g) > 0).map(group => (
            <button
              type="button"
              key={group}
              onClick={() => setSelectedGroup(group)}
              className={`dash-tab-btn${selectedGroup === group ? ' active' : ''}`}
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {group} ({groupCount(group)})
            </button>
          ))}
        </div>

        {error && (
          <div className="error" style={{ marginBottom: '12px' }}>
            {error}
            <button onClick={() => setError('')} className="error-close"><X size={14} /></button>
          </div>
        )}

        {loading ? (
          <div className="loading">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : filteredExercises.length === 0 ? (
          <div className="empty">
            <Dumbbell className="w-14 h-14 empty-icon" />
            <p className="empty-text">
              {searchTerm ? 'No hay resultados para esa búsqueda' : 'No tienes ejercicios aún'}
            </p>
            {!searchTerm && (
              <button onClick={openCreateModal} className="btn">
                <Plus className="w-5 h-5" />
                Crear primer ejercicio
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filteredExercises.map((exercise) => (
              <div
                key={exercise.id}
                onClick={() => setDetailExercise(exercise)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '14px 0',
                  borderBottom: '1px solid var(--card-border)',
                  minWidth: 0,
                  cursor: 'pointer',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: 'var(--white)',
                      letterSpacing: '-0.2px',
                      lineHeight: 1.25,
                    }}>
                      {exercise.name}
                    </span>
                  </div>
                  <div style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: 'var(--gold)',
                    marginTop: '3px',
                    letterSpacing: '0.2px',
                  }}>
                    {exercise.muscle_group}
                  </div>
                  {exercise.description && (
                    <p style={{
                      fontSize: '12.5px',
                      color: 'var(--gray-400)',
                      marginTop: '4px',
                      lineHeight: 1.4,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {exercise.description}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setDetailExercise(exercise) }}
                    className="icon-btn"
                    title="Ver ficha e información"
                    style={{ width: '32px', height: '32px', color: 'var(--gold)' }}
                  >
                    <Info className="w-4 h-4" />
                  </button>
                  <a
                    href={getYoutubeSearchUrl(exercise.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="icon-btn"
                    title="Ver ejecución en YouTube"
                    style={{ width: '32px', height: '32px', color: 'var(--gray-400)' }}
                  >
                    <Video className="w-4 h-4" />
                  </a>
                  {!exercise.is_system && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openEditModal(exercise) }}
                        className="icon-btn"
                        title="Editar"
                        style={{ width: '32px', height: '32px', color: 'var(--gray-400)' }}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDelete(exercise.id) }}
                        className="icon-btn danger"
                        title="Eliminar"
                        style={{ width: '32px', height: '32px', color: 'var(--gray-400)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal crear/editar */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={closeModal}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">
                  {editingExercise ? 'EDITAR EJERCICIO' : 'NUEVO EJERCICIO'}
                </h2>
                <button type="button" onClick={closeModal} className="icon-btn">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '16px' }}>
                  <label className="label">Nombre del ejercicio *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input"
                    placeholder="Ej: Press de banca"
                    required
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label className="label">Descripción (opcional)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="input"
                    placeholder="Ej: Ejercicio compuesto para pecho, enfocarse en el rango completo de movimiento"
                    rows={3}
                    style={{ resize: 'vertical', minHeight: '72px' }}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label className="label">Grupo muscular *</label>
                  <select
                    value={formData.muscle_group}
                    onChange={(e) => setFormData({ ...formData, muscle_group: e.target.value })}
                    className="select"
                    required
                  >
                    <option value="">Selecciona un grupo</option>
                    {MUSCLE_GROUPS.map(group => (
                      <option key={group} value={group}>{group}</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label className="label">ID de video YouTube (opcional)</label>
                  <input
                    type="text"
                    value={formData.youtube_video_id}
                    onChange={(e) => setFormData({ ...formData, youtube_video_id: e.target.value })}
                    className="input"
                    placeholder="Ej: dQw4w9WgXcQ"
                  />
                  <p style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>
                    El enlace buscará el ejercicio en YouTube automáticamente
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn"
                    style={{ flex: 1 }}
                  >
                    {saving ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    {editingExercise ? 'Guardar' : 'Crear'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {detailExercise && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10000,
              background: 'var(--black)',
              overflowY: 'auto',
              padding: '16px 16px 40px',
            }}
          >
            <div style={{ maxWidth: '520px', margin: '0 auto' }}>
              <ExerciseDetailModal
                exercise={detailExercise}
                onClose={() => setDetailExercise(null)}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
