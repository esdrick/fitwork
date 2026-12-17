'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SPRING_LIQUID, SPRING_PRESS } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import {
  Dumbbell, Plus, Edit2, Trash2, Search, X, ExternalLink,
  Loader2, Video, User, Sun, Moon, Info, ChevronRight
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { cacheSet, cacheGet } from '@/services/dataCache'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import HealthCategoryBar from '@/components/HealthCategoryBar'

export default function Exercises({ navigateTo }) {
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

  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}>
        <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
          {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
        </button>
        <span className="nrc-sticky-title">Ejercicios</span>
        <div className="nrc-top-bar-actions">
          <HeaderSyncIndicator />
          <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      <HealthCategoryBar
        activeId="exercises"
        onSelect={(targetPage) => {
          if (targetPage !== 'exercises') navigateTo(targetPage)
        }}
      />

      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Mis Ejercicios</h1>
            <p className="nrc-page-subtitle">{exercises.length} ejercicios disponibles</p>
          </div>
          <button type="button" onClick={openCreateModal} className="nrc-add-btn" title="Nuevo ejercicio">
            <Plus size={20} strokeWidth={2} />
          </button>
        </div>
      </div>

      <main className="main-container" style={{ paddingBottom: 112 }}>
        <div className="bento-stack">
        {/* Search — Native iOS inset search pill with pinch-out clear button */}
        <div style={{ position: 'relative' }}>
          <Search style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', width: '16px', height: '16px', pointerEvents: 'none' }} />
          <input
            type="text"
            placeholder="Buscar ejercicio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="sheet-search-pill"
            style={{
              height: '42px',
              paddingLeft: '40px',
              paddingRight: searchTerm ? '38px' : '14px',
              fontSize: '15px',
            }}
          />
          <AnimatePresence>
            {searchTerm && (
              <motion.button
                key="clear-search"
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchTerm('')}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                whileTap={{ scale: 0.85 }}
                transition={SPRING_PRESS}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  y: '-50%',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  border: 'none',
                  background: 'var(--surface-hover)',
                  color: 'var(--gray-300)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Muscle group filter pills (native iOS 26 horizontal pill strip) */}
        <div className="sheet-pill-strip" style={{ padding: '2px 0' }}>
          <button
            type="button"
            onClick={() => setSelectedGroup('')}
            className={`sheet-filter-pill${selectedGroup === '' ? ' active' : ''}`}
          >
            Todos · {exercises.length}
          </button>
          {MUSCLE_GROUPS.filter(g => groupCount(g) > 0).map(group => (
            <button
              type="button"
              key={group}
              onClick={() => setSelectedGroup(group)}
              className={`sheet-filter-pill${selectedGroup === group ? ' active' : ''}`}
            >
              {group} · {groupCount(group)}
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
          <div className="dash-section exercises-list-card">
            {filteredExercises.map((exercise) => (
              <div
                key={exercise.id}
                onClick={() => setDetailExercise(exercise)}
                className="exercise-list-row"
              >
                <span className="sheet-action-icon" style={{ width: 38, height: 38 }}>
                  <Dumbbell size={17} strokeWidth={2} />
                </span>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{
                    fontSize: '15.5px',
                    fontWeight: 600,
                    color: 'var(--white)',
                    letterSpacing: '-0.015em',
                    lineHeight: 1.25,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {exercise.name}
                  </div>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: 400,
                    color: 'var(--gray-400)',
                    marginTop: '2px',
                  }}>
                    {exercise.muscle_group}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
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
                  <ChevronRight size={17} style={{ color: 'var(--gray-500)', opacity: 0.65 }} />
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
                  {editingExercise ? 'Editar ejercicio' : 'Nuevo ejercicio'}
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
              padding: '0 16px 40px',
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
        </div>
      </main>
    </div>
  )
}
