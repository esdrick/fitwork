import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { exerciseService, MUSCLE_GROUPS, EXERCISE_TYPES, METRIC_TYPES } from '../services/exercises'
import {
  Dumbbell, Plus, Edit2, Trash2, Search, X, ExternalLink,
  Loader2, Video, ArrowLeft, LogOut, User, Sun, Moon, Activity, Timer
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { cacheSet, cacheGet } from '../services/dataCache'
import ExerciseDetailModal from '../components/ExerciseDetailModal'

export default function Exercises({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const [exercises, setExercises] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingExercise, setEditingExercise] = useState(null)
  const [viewingExercise, setViewingExercise] = useState(null)
  const [formData, setFormData] = useState({ name: '', muscle_group: '', description: '', youtube_video_id: '', gif_url: '', exercise_type: 'strength', metric_type: 'reps_weight' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadExercises() }, [])

  const loadExercises = async () => {
    setLoading(true)
    try {
      const data = await exerciseService.getAll()
      setExercises(data)
      cacheSet('exercises', data)
    } catch (err) {
      const cached = cacheGet('exercises')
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
    setFormData({ name: '', muscle_group: MUSCLE_GROUPS[0], description: '', youtube_video_id: '', gif_url: '', exercise_type: 'functional', metric_type: 'reps_weight' })
    setIsModalOpen(true)
  }

  const openEditModal = (exercise) => {
    setEditingExercise(exercise)
    setFormData({
      name: exercise.name,
      muscle_group: exercise.muscle_group,
      description: exercise.description || '',
      youtube_video_id: exercise.youtube_video_id || '',
      gif_url: exercise.gif_url || '',
      exercise_type: exercise.exercise_type || 'strength',
      metric_type: exercise.metric_type || 'reps_weight',
    })
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingExercise(null)
    setFormData({ name: '', muscle_group: '', description: '', youtube_video_id: '', gif_url: '', exercise_type: 'strength', metric_type: 'reps_weight' })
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
          <Dumbbell className="w-8 h-8" style={{ color: 'var(--gold)' }} />
          <span className="app-logo-text">FITWORK</span>
        </div>
        <div className="app-header-actions">
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer', border: 'none' }} title="Mi perfil">
            <User className="w-4 h-4" />
            <span>{user?.username}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="main-container">
        {/* Page header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h1 className="page-title">MIS EJERCICIOS</h1>
            <p className="page-subtitle">{exercises.length} ejercicios en tu biblioteca</p>
          </div>
          <button onClick={openCreateModal} className="btn">
            <Plus className="w-5 h-5" />
            Nuevo Ejercicio
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '16px' }}>
          <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-500)', width: '16px', height: '16px' }} />
          <input
            type="text"
            placeholder="Buscar ejercicio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
            style={{ paddingLeft: '40px' }}
          />
        </div>

        {/* Muscle group filter tabs */}
        <div className="tabs">
          <button
            onClick={() => setSelectedGroup('')}
            className={`tab ${selectedGroup === '' ? 'active' : ''}`}
          >
            Todos
            <span className="tab-count">{exercises.length}</span>
          </button>
          {MUSCLE_GROUPS.filter(g => groupCount(g) > 0).map(group => (
            <button
              key={group}
              onClick={() => setSelectedGroup(group)}
              className={`tab ${selectedGroup === group ? 'active' : ''}`}
            >
              {group}
              <span className="tab-count">{groupCount(group)}</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="error">
            {error}
            <button onClick={() => setError('')} className="error-close"><X size={14} /></button>
          </div>
        )}

        {loading ? (
          <div className="grid-3" style={{ gap: '16px' }}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="skeleton-box" style={{ height: '90px', borderRadius: 'var(--radius-md)' }} />
            ))}
          </div>
        ) : filteredExercises.length === 0 ? (
          <div className="empty">
            <Dumbbell className="w-16 h-16 empty-icon" />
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
          <div className="grid-1 grid-md-2 grid-lg-3">
            {filteredExercises.map((exercise) => (
              <div
                key={exercise.id}
                className="card"
                style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column' }}
                onClick={() => setViewingExercise(exercise)}
              >
                <div className="card-header" style={{ marginBottom: '8px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 className="card-heading">{exercise.name}</h3>
                    <span className="badge badge-gold" style={{ marginTop: '8px', display: 'inline-flex' }}>
                      {exercise.muscle_group}
                    </span>
                    {exercise.description && (
                      <p className="card-desc" style={{ marginTop: '8px' }}>{exercise.description}</p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }} onClick={e => e.stopPropagation()}>
                    {!exercise.is_system && (
                      <button
                        type="button"
                        onClick={() => openEditModal(exercise)}
                        className="action-icon"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {!exercise.is_system && (
                      <button
                        type="button"
                        onClick={() => handleDelete(exercise.id)}
                        className="action-icon delete"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="card-link"
                  style={{
                    marginTop: 'auto',
                    background: 'none',
                    border: 'none',
                    borderTop: '1px solid var(--card-border)',
                    width: '100%',
                    paddingTop: '12px'
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setViewingExercise(exercise)
                  }}
                >
                  <Video className="w-4 h-4" />
                  Ver técnica y anatomía
                </button>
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

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <label className="label">Modalidad *</label>
                    <select
                      value={formData.exercise_type}
                      onChange={(e) => setFormData({ ...formData, exercise_type: e.target.value })}
                      className="select"
                    >
                      {EXERCISE_TYPES.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Métrica principal *</label>
                    <select
                      value={formData.metric_type}
                      onChange={(e) => setFormData({ ...formData, metric_type: e.target.value })}
                      className="select"
                    >
                      {METRIC_TYPES.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>


                <div style={{ marginBottom: '16px' }}>
                  <label className="label">ID de video YouTube (opcional)</label>
                  <input
                    type="text"
                    value={formData.youtube_video_id}
                    onChange={(e) => setFormData({ ...formData, youtube_video_id: e.target.value })}
                    className="input"
                    placeholder="Ej: dQw4w9WgXcQ"
                  />
                  <p style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>
                    Si se deja vacío, el sistema buscará el clip del ejercicio automáticamente
                  </p>
                </div>

                <div style={{ marginBottom: '24px' }}>
                  <label className="label">URL de GIF o Imagen demostrativa (opcional)</label>
                  <input
                    type="url"
                    value={formData.gif_url}
                    onChange={(e) => setFormData({ ...formData, gif_url: e.target.value })}
                    className="input"
                    placeholder="https://.../tecnica.gif"
                  />
                  <p style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>
                    Enlace directo a animación GIF o ilustración biomecánica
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

        {viewingExercise && (
          <ExerciseDetailModal
            exercise={viewingExercise}
            onClose={() => setViewingExercise(null)}
            onAskCoach={(ex) => {
              setViewingExercise(null)
              navigateTo('coach')
            }}
          />
        )}
      </main>
    </div>
  )
}
