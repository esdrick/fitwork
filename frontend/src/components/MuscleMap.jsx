'use client'

import React, { useState } from 'react'
import { MUSCLE_PARTS, MUSCLE_LABELS } from '../data/exerciseGuideData'

/**
 * Mapa Anatómico Humano Vectorial (Frontal y Dorsal)
 * Soporta selección interactiva, mapa de calor (heatmap por volumen o series),
 * y resaltado del músculo seleccionado en estilo Fitness Park Gold (#FDD209).
 */
export default function MuscleMap({
  primaryMuscles = [],
  secondaryMuscles = [],
  selectedMuscle = null,
  onSelectMuscle = null,
  heatmapData = null, // { [muscleKey]: { sets: number, volume: number } | number }
  interactive = true,
  showLegend = true,
  showTooltip = true,
  className = ''
}) {
  const [hoveredMuscle, setHoveredMuscle] = useState(null)

  const isSelected = (muscleKey) => {
    if (!selectedMuscle) return false
    if (Array.isArray(selectedMuscle)) return selectedMuscle.includes(muscleKey)
    return selectedMuscle === muscleKey
  }

  const isPrimary = (muscleKey) => Array.isArray(primaryMuscles) && primaryMuscles.includes(muscleKey)
  const isSecondary = (muscleKey) => Array.isArray(secondaryMuscles) && secondaryMuscles.includes(muscleKey)

  const getHeatmapColor = (muscleKey) => {
    if (!heatmapData || typeof heatmapData !== 'object') return null
    const val = typeof heatmapData[muscleKey] === 'number'
      ? heatmapData[muscleKey]
      : (heatmapData[muscleKey]?.sets || 0)
    if (!val || val <= 0) return null
    if (val < 4) return 'rgba(var(--gold-rgb), 0.35)'
    if (val < 10) return 'rgba(var(--gold-rgb), 0.65)'
    if (val < 18) return '#fdd209'
    return '#ffe247'
  }

  const getMuscleFill = (muscleKey) => {
    if (isSelected(muscleKey)) {
      return 'var(--gold, #fdd209)'
    }
    const heat = getHeatmapColor(muscleKey)
    if (heat) return heat
    if (isPrimary(muscleKey)) {
      return 'var(--muscle-active-bg, #fdd209)'
    }
    if (isSecondary(muscleKey)) {
      return 'var(--muscle-secondary-bg, rgba(var(--gold-rgb), 0.45))'
    }
    return 'var(--muscle-inactive-bg, #1e1f24)'
  }

  const getMuscleStroke = (muscleKey) => {
    if (isSelected(muscleKey)) {
      return '#ffffff'
    }
    const heat = getHeatmapColor(muscleKey)
    if (heat) return '#ffe247'
    if (isPrimary(muscleKey)) {
      return 'var(--muscle-active-stroke, #ffe247)'
    }
    if (isSecondary(muscleKey)) {
      return 'var(--muscle-secondary-stroke, #ca8a04)'
    }
    return 'var(--muscle-inactive-stroke, #383a42)'
  }

  const getFilter = (muscleKey) => {
    if (isSelected(muscleKey)) {
      return 'drop-shadow(0 0 8px rgba(var(--gold-rgb), 0.85))'
    }
    if (getHeatmapColor(muscleKey) || isPrimary(muscleKey)) {
      return 'drop-shadow(0 0 5px var(--gold-border))'
    }
    return 'none'
  }

  const handleClick = (key, e) => {
    if (e) e.stopPropagation?.()
    if (onSelectMuscle) {
      onSelectMuscle(key, MUSCLE_LABELS[key] || key)
    }
  }

  const handleMouseEnter = (key) => {
    if (interactive && MUSCLE_LABELS[key]) {
      setHoveredMuscle(MUSCLE_LABELS[key])
    }
  }

  const handleMouseLeave = () => {
    if (interactive) {
      setHoveredMuscle(null)
    }
  }

  const activeLabel = hoveredMuscle || (typeof selectedMuscle === 'string' ? MUSCLE_LABELS[selectedMuscle] : null)

  return (
    <div className={`muscle-map-container ${className}`} style={{
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '16px 12px',
      background: 'var(--card-bg, rgba(22, 22, 26, 0.7))',
      borderRadius: 'var(--radius-md, 10px)',
      border: '1px solid var(--card-border, var(--surface-subtle))',
      boxSizing: 'border-box'
    }}>
      {/* Tooltip o Nombre del Músculo */}
      {showTooltip && (
        <div style={{
          height: '26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '10px',
          fontSize: '12px',
          fontWeight: 700,
          color: activeLabel ? 'var(--gold)' : 'var(--gray-400)',
          letterSpacing: '0.4px',
          textAlign: 'center',
          transition: 'color 0.2s ease',
          textTransform: 'uppercase'
        }}>
          {activeLabel ? `👉 ${activeLabel}` : (onSelectMuscle ? 'Toca cualquier músculo para ver su progreso' : 'Pasa el cursor para ver cada músculo')}
        </div>
      )}

      {/* Figuras Anatómicas (Frontal y Dorsal) */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '24px',
        width: '100%',
        maxWidth: '380px'
      }}>
        {/* ─── VISTA FRONTAL ────────────────────────────────────────── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--gray-500)', marginBottom: '6px', textTransform: 'uppercase' }}>
            Vista Frontal
          </span>
          <svg viewBox="0 0 160 340" style={{ width: '100%', height: 'auto', maxHeight: '280px', overflow: 'visible', touchAction: 'manipulation' }}>
            {/* Silueta base del cuerpo */}
            {/* Cabeza y cuello */}
            <circle cx="80" cy="24" r="14" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1.2" />
            <path d="M74,38 L86,38 L88,48 L72,48 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />

            {/* Trapecio Frontal */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.TRAPS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.TRAPS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              <path
                d="M72,46 L62,56 L72,56 Z M88,46 L98,56 L88,56 Z"
                fill={getMuscleFill(MUSCLE_PARTS.TRAPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.TRAPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.TRAPS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.TRAPS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Deltoides Anteriores / Laterales (Hombros) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.FRONT_DELTS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.FRONT_DELTS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Hombro Izquierdo */}
              <path
                d="M58,54 C50,56 46,65 48,74 C50,80 54,82 58,78 C61,72 62,62 58,54 Z"
                fill={getMuscleFill(MUSCLE_PARTS.FRONT_DELTS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.FRONT_DELTS)}
                strokeWidth={isSelected(MUSCLE_PARTS.FRONT_DELTS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.FRONT_DELTS), transition: 'all 0.2s' }}
              />
              {/* Hombro Derecho */}
              <path
                d="M102,54 C110,56 114,65 112,74 C110,80 106,82 102,78 C99,72 98,62 102,54 Z"
                fill={getMuscleFill(MUSCLE_PARTS.FRONT_DELTS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.FRONT_DELTS)}
                strokeWidth={isSelected(MUSCLE_PARTS.FRONT_DELTS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.FRONT_DELTS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Pectoral Mayor (Pecho) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.CHEST, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.CHEST)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Pectoral Izquierdo */}
              <path
                d="M62,56 C70,56 78,57 78,60 L78,82 C72,83 62,80 60,70 C59,64 60,58 62,56 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CHEST)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CHEST)}
                strokeWidth={isSelected(MUSCLE_PARTS.CHEST) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.CHEST), transition: 'all 0.2s' }}
              />
              {/* Pectoral Derecho */}
              <path
                d="M98,56 C90,56 82,57 82,60 L82,82 C88,83 98,80 100,70 C101,64 100,58 98,56 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CHEST)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CHEST)}
                strokeWidth={isSelected(MUSCLE_PARTS.CHEST) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.CHEST), transition: 'all 0.2s' }}
              />
            </g>

            {/* Bíceps Braquial */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.BICEPS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.BICEPS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Bíceps Izquierdo */}
              <path
                d="M48,78 C44,84 43,96 46,104 C49,106 53,104 55,98 C57,90 56,82 52,78 Z"
                fill={getMuscleFill(MUSCLE_PARTS.BICEPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.BICEPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.BICEPS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.BICEPS), transition: 'all 0.2s' }}
              />
              {/* Bíceps Derecho */}
              <path
                d="M112,78 C116,84 117,96 114,104 C111,106 107,104 105,98 C103,90 104,82 108,78 Z"
                fill={getMuscleFill(MUSCLE_PARTS.BICEPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.BICEPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.BICEPS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.BICEPS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Antebrazos Frontales */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.FOREARMS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.FOREARMS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Antebrazo Izquierdo */}
              <path
                d="M45,108 C39,116 34,130 36,142 C38,144 42,143 45,136 C48,128 50,118 48,108 Z"
                fill={getMuscleFill(MUSCLE_PARTS.FOREARMS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.FOREARMS)}
                strokeWidth={isSelected(MUSCLE_PARTS.FOREARMS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.FOREARMS), transition: 'all 0.2s' }}
              />
              {/* Antebrazo Derecho */}
              <path
                d="M115,108 C121,116 126,130 124,142 C122,144 118,143 115,136 C112,128 110,118 112,108 Z"
                fill={getMuscleFill(MUSCLE_PARTS.FOREARMS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.FOREARMS)}
                strokeWidth={isSelected(MUSCLE_PARTS.FOREARMS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.FOREARMS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Recto Abdominal (Six Pack) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.ABS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.ABS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Fila 1 */}
              <rect x="71" y="85" width="8" height="11" rx="2" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
              <rect x="81" y="85" width="8" height="11" rx="2" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
              {/* Fila 2 */}
              <rect x="71" y="98" width="8" height="12" rx="2" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
              <rect x="81" y="98" width="8" height="12" rx="2" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
              {/* Fila 3 (Inferiores) */}
              <path d="M71,112 L79,112 L77,126 L73,124 Z" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
              <path d="M81,112 L89,112 L87,124 L83,126 Z" fill={getMuscleFill(MUSCLE_PARTS.ABS)} stroke={getMuscleStroke(MUSCLE_PARTS.ABS)} strokeWidth={isSelected(MUSCLE_PARTS.ABS) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.ABS) }} />
            </g>

            {/* Oblicuos */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.OBLIQUES, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.OBLIQUES)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              <path d="M62,84 L69,87 L69,114 C64,110 61,100 62,84 Z" fill={getMuscleFill(MUSCLE_PARTS.OBLIQUES)} stroke={getMuscleStroke(MUSCLE_PARTS.OBLIQUES)} strokeWidth={isSelected(MUSCLE_PARTS.OBLIQUES) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.OBLIQUES) }} />
              <path d="M98,84 L91,87 L91,114 C96,110 99,100 98,84 Z" fill={getMuscleFill(MUSCLE_PARTS.OBLIQUES)} stroke={getMuscleStroke(MUSCLE_PARTS.OBLIQUES)} strokeWidth={isSelected(MUSCLE_PARTS.OBLIQUES) ? '1.2' : '0.8'} style={{ filter: getFilter(MUSCLE_PARTS.OBLIQUES) }} />
            </g>

            {/* Caderas / Pelvis base */}
            <path d="M66,120 L94,120 L96,140 L80,146 L64,140 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />

            {/* Cuádriceps (Muslos) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.QUADS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.QUADS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Cuádriceps Izquierdo */}
              <path
                d="M65,142 C56,155 53,180 56,206 C59,214 68,216 73,208 C76,196 77,165 76,144 Z"
                fill={getMuscleFill(MUSCLE_PARTS.QUADS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.QUADS)}
                strokeWidth={isSelected(MUSCLE_PARTS.QUADS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.QUADS), transition: 'all 0.2s' }}
              />
              {/* Cuádriceps Derecho */}
              <path
                d="M95,142 C104,155 107,180 104,206 C101,214 92,216 87,208 C84,196 83,165 84,144 Z"
                fill={getMuscleFill(MUSCLE_PARTS.QUADS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.QUADS)}
                strokeWidth={isSelected(MUSCLE_PARTS.QUADS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.QUADS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Rodillas */}
            <circle cx="66" cy="222" r="5" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />
            <circle cx="94" cy="222" r="5" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />

            {/* Gemelos / Tibiales Frontales */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.CALVES, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.CALVES)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Pierna Izquierda */}
              <path
                d="M62,230 C55,242 54,264 59,286 C62,294 68,294 70,286 C72,274 71,250 69,230 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CALVES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CALVES)}
                strokeWidth={isSelected(MUSCLE_PARTS.CALVES) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.CALVES), transition: 'all 0.2s' }}
              />
              {/* Pierna Derecha */}
              <path
                d="M98,230 C105,242 106,264 101,286 C98,294 92,294 90,286 C88,274 89,250 91,230 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CALVES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CALVES)}
                strokeWidth={isSelected(MUSCLE_PARTS.CALVES) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.CALVES), transition: 'all 0.2s' }}
              />
            </g>

            {/* Pies */}
            <path d="M56,296 C50,305 52,312 60,314 L68,314 L68,296 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />
            <path d="M104,296 C110,305 108,312 100,314 L92,314 L92,296 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />
          </svg>
        </div>

        {/* ─── VISTA DORSAL (ESPALDA) ─────────────────────────────────── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--gray-500)', marginBottom: '6px', textTransform: 'uppercase' }}>
            Vista Posterior
          </span>
          <svg viewBox="0 0 160 340" style={{ width: '100%', height: 'auto', maxHeight: '280px', overflow: 'visible', touchAction: 'manipulation' }}>
            {/* Cabeza posterior */}
            <circle cx="80" cy="24" r="14" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1.2" />
            <path d="M74,38 L86,38 L88,48 L72,48 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />

            {/* Trapecio Dorsal */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.TRAPS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.TRAPS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              <path
                d="M72,48 L88,48 L104,58 L80,94 L56,58 Z"
                fill={getMuscleFill(MUSCLE_PARTS.TRAPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.TRAPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.TRAPS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.TRAPS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Deltoides Posteriores */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.REAR_DELTS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.REAR_DELTS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Izquierdo */}
              <path
                d="M54,58 C46,62 44,72 48,80 C52,82 56,76 58,70 C59,65 58,60 54,58 Z"
                fill={getMuscleFill(MUSCLE_PARTS.REAR_DELTS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.REAR_DELTS)}
                strokeWidth={isSelected(MUSCLE_PARTS.REAR_DELTS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.REAR_DELTS), transition: 'all 0.2s' }}
              />
              {/* Derecho */}
              <path
                d="M106,58 C114,62 116,72 112,80 C108,82 104,76 102,70 C101,65 102,60 106,58 Z"
                fill={getMuscleFill(MUSCLE_PARTS.REAR_DELTS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.REAR_DELTS)}
                strokeWidth={isSelected(MUSCLE_PARTS.REAR_DELTS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.REAR_DELTS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Dorsal Ancho (Lats) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.LATS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.LATS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Dorsal Izquierdo */}
              <path
                d="M58,74 C55,86 58,106 67,118 L76,104 L78,86 C68,76 62,74 58,74 Z"
                fill={getMuscleFill(MUSCLE_PARTS.LATS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.LATS)}
                strokeWidth={isSelected(MUSCLE_PARTS.LATS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.LATS), transition: 'all 0.2s' }}
              />
              {/* Dorsal Derecho */}
              <path
                d="M102,74 C105,86 102,106 93,118 L84,104 L82,86 C92,76 98,74 102,74 Z"
                fill={getMuscleFill(MUSCLE_PARTS.LATS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.LATS)}
                strokeWidth={isSelected(MUSCLE_PARTS.LATS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.LATS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Tríceps Braquial */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.TRICEPS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.TRICEPS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Tríceps Izquierdo */}
              <path
                d="M48,82 C43,88 42,100 45,108 C48,110 52,108 54,102 C56,94 54,86 48,82 Z"
                fill={getMuscleFill(MUSCLE_PARTS.TRICEPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.TRICEPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.TRICEPS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.TRICEPS), transition: 'all 0.2s' }}
              />
              {/* Tríceps Derecho */}
              <path
                d="M112,82 C117,88 118,100 115,108 C112,110 108,108 106,102 C104,94 106,86 112,82 Z"
                fill={getMuscleFill(MUSCLE_PARTS.TRICEPS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.TRICEPS)}
                strokeWidth={isSelected(MUSCLE_PARTS.TRICEPS) ? '1.8' : '1'}
                style={{ filter: getFilter(MUSCLE_PARTS.TRICEPS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Antebrazo Posterior */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.FOREARMS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.FOREARMS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              <path d="M45,110 C40,118 36,132 38,142 C40,144 44,142 46,136 C48,128 49,118 45,110 Z" fill={getMuscleFill(MUSCLE_PARTS.FOREARMS)} stroke={getMuscleStroke(MUSCLE_PARTS.FOREARMS)} strokeWidth={isSelected(MUSCLE_PARTS.FOREARMS) ? '1.8' : '1'} style={{ filter: getFilter(MUSCLE_PARTS.FOREARMS) }} />
              <path d="M115,110 C120,118 124,132 122,142 C120,144 116,142 114,136 C112,128 111,118 115,110 Z" fill={getMuscleFill(MUSCLE_PARTS.FOREARMS)} stroke={getMuscleStroke(MUSCLE_PARTS.FOREARMS)} strokeWidth={isSelected(MUSCLE_PARTS.FOREARMS) ? '1.8' : '1'} style={{ filter: getFilter(MUSCLE_PARTS.FOREARMS) }} />
            </g>

            {/* Lumbares / Erectores Espinales */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.LOWER_BACK, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.LOWER_BACK)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              <path
                d="M68,116 L78,112 L78,136 L68,138 Z M92,116 L82,112 L82,136 L92,138 Z"
                fill={getMuscleFill(MUSCLE_PARTS.LOWER_BACK)}
                stroke={getMuscleStroke(MUSCLE_PARTS.LOWER_BACK)}
                strokeWidth={isSelected(MUSCLE_PARTS.LOWER_BACK) ? '1.5' : '0.8'}
                style={{ filter: getFilter(MUSCLE_PARTS.LOWER_BACK), transition: 'all 0.2s' }}
              />
            </g>

            {/* Glúteos */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.GLUTES, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.GLUTES)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Glúteo Izquierdo */}
              <path
                d="M64,138 C56,144 56,162 62,176 C68,184 76,182 78,170 C80,158 78,140 64,138 Z"
                fill={getMuscleFill(MUSCLE_PARTS.GLUTES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.GLUTES)}
                strokeWidth={isSelected(MUSCLE_PARTS.GLUTES) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.GLUTES), transition: 'all 0.2s' }}
              />
              {/* Glúteo Derecho */}
              <path
                d="M96,138 C104,144 104,162 98,176 C92,184 84,182 82,170 C80,158 82,140 96,138 Z"
                fill={getMuscleFill(MUSCLE_PARTS.GLUTES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.GLUTES)}
                strokeWidth={isSelected(MUSCLE_PARTS.GLUTES) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.GLUTES), transition: 'all 0.2s' }}
              />
            </g>

            {/* Isquiosurales / Femorales */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.HAMSTRINGS, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.HAMSTRINGS)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Fémur Izquierdo */}
              <path
                d="M60,180 C54,192 56,206 60,218 C64,222 72,220 74,212 C78,198 76,182 72,180 Z"
                fill={getMuscleFill(MUSCLE_PARTS.HAMSTRINGS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.HAMSTRINGS)}
                strokeWidth={isSelected(MUSCLE_PARTS.HAMSTRINGS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.HAMSTRINGS), transition: 'all 0.2s' }}
              />
              {/* Fémur Derecho */}
              <path
                d="M100,180 C106,192 104,206 100,218 C96,222 88,220 86,212 C82,198 84,182 88,180 Z"
                fill={getMuscleFill(MUSCLE_PARTS.HAMSTRINGS)}
                stroke={getMuscleStroke(MUSCLE_PARTS.HAMSTRINGS)}
                strokeWidth={isSelected(MUSCLE_PARTS.HAMSTRINGS) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.HAMSTRINGS), transition: 'all 0.2s' }}
              />
            </g>

            {/* Hueco poplíteo rodilla posterior */}
            <circle cx="66" cy="224" r="4" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="0.8" />
            <circle cx="94" cy="224" r="4" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="0.8" />

            {/* Gemelos Posteriores (Gastrocnemio y Sóleo) */}
            <g
              onClick={(e) => handleClick(MUSCLE_PARTS.CALVES, e)}
              onMouseEnter={() => handleMouseEnter(MUSCLE_PARTS.CALVES)}
              onMouseLeave={handleMouseLeave}
              cursor="pointer"
            >
              {/* Gemelo Izquierdo */}
              <path
                d="M62,230 C53,240 54,260 58,278 C62,288 68,288 70,280 C74,266 72,246 68,230 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CALVES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CALVES)}
                strokeWidth={isSelected(MUSCLE_PARTS.CALVES) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.CALVES), transition: 'all 0.2s' }}
              />
              {/* Gemelo Derecho */}
              <path
                d="M98,230 C107,240 106,260 102,278 C98,288 92,288 90,280 C86,266 88,246 92,230 Z"
                fill={getMuscleFill(MUSCLE_PARTS.CALVES)}
                stroke={getMuscleStroke(MUSCLE_PARTS.CALVES)}
                strokeWidth={isSelected(MUSCLE_PARTS.CALVES) ? '1.8' : '1.2'}
                style={{ filter: getFilter(MUSCLE_PARTS.CALVES), transition: 'all 0.2s' }}
              />
            </g>

            {/* Talones de Aquiles */}
            <rect x="63" y="286" width="6" height="18" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="0.8" />
            <rect x="91" y="286" width="6" height="18" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="0.8" />

            {/* Pies posteriores */}
            <path d="M58,304 C52,310 54,316 66,316 L66,304 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />
            <path d="M102,304 C108,310 106,316 94,316 L94,304 Z" fill="var(--muscle-inactive-bg, #1e1f24)" stroke="var(--muscle-inactive-stroke, #383a42)" strokeWidth="1" />
          </svg>
        </div>
      </div>

      {/* Leyenda de colores */}
      {showLegend && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '14px',
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid var(--card-border, var(--surface-subtle))',
          width: '100%',
          maxWidth: '380px',
          fontSize: '11px',
          color: 'var(--gray-400)'
        }}>
          {heatmapData ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#1e1f24', border: '1px solid #383a42' }} />
                <span>0 series</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'rgba(var(--gold-rgb), 0.4)' }} />
                <span>1–5 series</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'rgba(var(--gold-rgb), 0.7)' }} />
                <span>6–12 series</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--gold)', boxShadow: '0 0 6px var(--gold-border)' }} />
                <span>13+ series (Óptimo)</span>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--muscle-active-bg, var(--gold))', boxShadow: '0 0 6px var(--gold-border)' }} />
                <span>Músculo Principal</span>
              </div>
              {secondaryMuscles && secondaryMuscles.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--muscle-secondary-bg)', border: '1px solid var(--muscle-secondary-stroke)' }} />
                  <span>Músculo Secundario</span>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
