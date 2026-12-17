'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { MODAL_BACKDROP_VARIANTS, MODAL_CARD_VARIANTS, SPRING_PRESS } from '@/lib/motion'
import {
  ArrowLeft,
  Video,
  ExternalLink,
  Sparkles,
  Dumbbell,
  User,
  Activity,
  Cpu,
  Layers,
  Flame,
  RefreshCw,
  Zap,
  Info,
  CheckCircle2,
  AlertTriangle,
  Play
} from 'lucide-react'
import MuscleMap from './MuscleMap'
import { getExerciseGuideInfo } from '@/data/exerciseGuideData'

// Mapeo de iconos para los tipos de equipamiento
function getEquipmentIcon(iconName) {
  const props = { size: 22, color: 'var(--gold, #fdd209)' }
  switch (iconName) {
    case 'User': return <User {...props} />
    case 'Dumbbell': return <Dumbbell {...props} />
    case 'Activity': return <Activity {...props} />
    case 'Cpu': return <Cpu {...props} />
    case 'Layers': return <Layers {...props} />
    case 'Flame': return <Flame {...props} />
    case 'RefreshCw': return <RefreshCw {...props} />
    case 'Zap': return <Zap {...props} />
    default: return <Dumbbell {...props} />
  }
}

export default function ExerciseDetailModal({ exercise, onClose, onAskCoach }) {
  const [isPlayingVideo, setIsPlayingVideo] = useState(false)
  const [mediaTab, setMediaTab] = useState('gif')
  const [imageError, setImageError] = useState(false)

  if (!exercise) return null

  const info = getExerciseGuideInfo(exercise)
  const youtubeId = exercise.youtube_video_id || info?.youtubeVideoId
  const gifUrl = !imageError ? (exercise.gif_url || info?.gifUrl) : null
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(exercise.name + ' tecnica gym ejecucion')}`

  const handleConsultCoach = () => {
    if (onAskCoach) {
      onAskCoach(exercise)
    }
  }

  return (
    <motion.div
      className="exercise-detail-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={exercise.name}
      variants={MODAL_BACKDROP_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <motion.div
        className="exercise-detail-modal"
        variants={MODAL_CARD_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        {/* ─── HEADER DE NAVEGACIÓN ────────────────────────────────────── */}
        <div className="exercise-detail-header">
          <motion.button
            type="button"
            onClick={onClose}
            className="exercise-detail-back-btn"
            title="Volver"
            whileTap={{ scale: 0.90 }}
            transition={SPRING_PRESS}
          >
            <ArrowLeft size={18} />
          </motion.button>
          <div className="exercise-detail-title-wrapper">
            <h2 className="exercise-detail-title">{exercise.name}</h2>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <span className="badge badge-gold" style={{ fontSize: '10px', padding: '3px 8px' }}>
                {info?.category || exercise.muscle_group}
              </span>
              <span className="badge" style={{
                fontSize: '10px',
                padding: '3px 8px',
                background: 'var(--gray-800)',
                color: 'var(--gray-300)',
                border: '1px solid var(--gray-700)'
              }}>
                {info?.region || 'FITWORK'}
              </span>
            </div>
          </div>
        </div>

        {/* ─── CONTENIDO CON SCROLL ─────────────────────────────────────── */}
        <div className="exercise-detail-body bento-stack">
          {/* 1. SECCIÓN MULTIMEDIA (GIF EN BUCLE / VÍDEO YOUTUBE) */}
          <div className="exercise-media-card dash-section">
            {/* Si existen ambos (GIF y vídeo), mostrar selector de pestañas subrayado */}
            {gifUrl && youtubeId && (
              <div className="dash-tabs" style={{ marginBottom: '14px' }}>
                <button
                  type="button"
                  onClick={() => { setMediaTab('gif'); setIsPlayingVideo(false); }}
                  className={`dash-tab-btn${mediaTab === 'gif' ? ' active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Sparkles size={12} />
                  Animación (GIF)
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTab('video')}
                  className={`dash-tab-btn${mediaTab === 'video' ? ' active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Video size={12} />
                  Vídeo YouTube
                </button>
              </div>
            )}

            {/* CASO A: Se muestra el GIF animado */}
            {gifUrl && (mediaTab === 'gif' || !youtubeId) ? (
              <div style={{
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--card-bg)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid var(--gold-border)',
                  borderRadius: '9999px',
                  padding: '3px 10px',
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'var(--gold)',
                  letterSpacing: '0.6px',
                  textTransform: 'uppercase',
                  zIndex: 2
                }}>
                  <Sparkles size={11} />
                  Técnica en bucle
                </div>

                <div style={{
                  width: '100%',
                  minHeight: '200px',
                  maxHeight: '260px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--radius-sm, 8px)',
                  overflow: 'hidden',
                  background: 'radial-gradient(circle at center, var(--gold-tint) 0%, var(--card-bg) 80%)'
                }}>
                  <img
                    src={gifUrl}
                    alt={`Técnica de ${exercise.name}`}
                    onError={() => setImageError(true)}
                    loading="eager"
                    style={{
                      maxHeight: '240px',
                      maxWidth: '100%',
                      objectFit: 'contain',
                      borderRadius: 'var(--radius-sm, 8px)'
                    }}
                  />
                </div>

                <div style={{
                  marginTop: '12px',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--card-border)'
                }}>
                  <span style={{ fontSize: '11px', color: 'var(--gray-400)' }}>
                    Demostración biomecánica continua
                  </span>
                  <a
                    href={searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '12px',
                      color: 'var(--gold)',
                      textDecoration: 'none',
                      fontWeight: 600
                    }}
                  >
                    <Play size={12} fill="var(--gold)" />
                    Clips en YouTube
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            ) : youtubeId ? (
              /* CASO B: Vídeo de YouTube integrado */
              isPlayingVideo ? (
                <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', height: 0, borderRadius: 'var(--radius-md, 10px)', overflow: 'hidden' }}>
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
                    title={`Técnica de ${exercise.name}`}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div
                  className="exercise-video-thumbnail"
                  onClick={() => setIsPlayingVideo(true)}
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '220px',
                    borderRadius: 'var(--radius-md, 10px)',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    background: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.85)), url(https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg) center/cover no-repeat`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px',
                    border: '1px solid var(--card-border)'
                  }}
                >
                  <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    background: 'var(--gold)',
                    color: 'var(--btn-text)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 6px 24px var(--gold-border)'
                  }}>
                    <Play size={24} fill="var(--btn-text)" style={{ marginLeft: '3px' }} />
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                    Reproducir Vídeo de Técnica
                  </span>
                </div>
              )
            ) : (
              /* CASO C: Placeholder minimalista centrado */
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  padding: '14px 0 6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--gold)' }}>
                  <Video size={20} />
                  <span style={{ fontFamily: 'var(--font)', fontSize: '17px', fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--white)' }}>
                    Técnica visual
                  </span>
                </div>
                <p style={{ fontSize: '13.5px', color: 'var(--gray-400)', textAlign: 'center', maxWidth: '320px', margin: '8px auto 16px', lineHeight: 1.45 }}>
                  Aprende la ejecución correcta y mira los mejores clips paso a paso en YouTube.
                </p>
                <a
                  href={searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ fontSize: '13.5px', height: '42px', padding: '0 20px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Play size={14} fill="currentColor" />
                  Ver en YouTube
                  <ExternalLink size={13} style={{ marginLeft: '4px' }} />
                </a>
              </div>
            )}
          </div>

          {/* 2. SECCIÓN INSTRUCCIONES */}
          <div className="exercise-section dash-section">
            <div className="exercise-section-header" style={{ marginBottom: '12px' }}>
              <span className="exercise-section-title">Instrucciones</span>
            </div>
            <div>
              <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {info?.instructions?.map((step, idx) => (
                  <li key={idx} style={{ fontSize: '14px', color: 'var(--white)', lineHeight: '1.5' }}>
                    {step}
                  </li>
                ))}
              </ol>

              {info?.mistakesToAvoid && (
                <div style={{
                  marginTop: '14px',
                  padding: '10px 12px',
                  borderRadius: '14px',
                  background: 'rgba(255, 59, 48, 0.08)',
                  border: '1px solid rgba(255, 59, 48, 0.18)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px'
                }}>
                  <AlertTriangle size={14} color="var(--red)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ fontSize: '12.5px', color: 'var(--red)', lineHeight: '1.45' }}>
                    <strong>Error común a evitar:</strong> {info.mistakesToAvoid}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. SECCIÓN MATERIAL NECESARIO */}
          <div className="exercise-section dash-section">
            <div className="exercise-section-header" style={{ marginBottom: '12px' }}>
              <span className="exercise-section-title">Material necesario</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {info?.equipment?.map((eq, i) => (
                <div
                  key={i}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '7px 13px',
                    borderRadius: '999px',
                    border: '1px solid var(--card-border)',
                    background: 'var(--surface-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {getEquipmentIcon(eq.icon)}
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--white)' }}>{eq.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 4. SECCIÓN MÚSCULOS TRABAJADOS & MAPA ANATÓMICO */}
          <div className="exercise-section dash-section">
            <div className="exercise-section-header" style={{ marginBottom: '12px' }}>
              <span className="exercise-section-title">Músculos trabajados</span>
              <span style={{
                color: 'var(--gold)',
                fontSize: '11.5px',
                fontWeight: 600,
              }}>
                {info?.region || 'Tren superior'}
              </span>
            </div>

            {/* Mapa Anatómico SVG Interactivo */}
            <MuscleMap
              primaryMuscles={info?.primaryMuscles || []}
              secondaryMuscles={info?.secondaryMuscles || []}
            />
          </div>

          {/* 5. CONSULTA TÉCNICA CON FITCOACH IA */}
          {onAskCoach && (
            <div style={{ marginTop: '8px', marginBottom: '16px' }}>
              <button
                type="button"
                onClick={handleConsultCoach}
                className="btn btn-secondary"
                style={{
                  width: '100%',
                  height: '46px',
                  borderRadius: '9999px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  fontWeight: 700,
                  fontSize: '13px'
                }}
              >
                <Sparkles size={16} color="var(--gold, #fdd209)" />
                Preguntar técnica a FitCoach IA
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
