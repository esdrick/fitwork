'use client'

/**
 * Native iOS 26 Card Skeletons — replaces spinning loaders on every screen.
 * Variants: 'dashboard' | 'workouts' | 'detail' | 'routines' | 'exercises' | 'nutrition' | 'wellness' | 'summary' | 'progress'
 */
export default function ScreenSkeleton({ variant = 'dashboard' }) {
  if (variant === 'nutrition') {
    return (
      <div className="bento-stack" aria-busy="true" aria-label="Cargando nutrición">
        {/* Hero calories + 3 macros */}
        <div className="nrc-cal-hero" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="skeleton-box" style={{ width: 148, height: 32, borderRadius: 10 }} />
            <div className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
          </div>
          <div className="skeleton-box" style={{ width: '100%', height: 8, borderRadius: 99 }} />
          <div className="nrc-metric-strip">
            {[1, 2, 3].map(i => (
              <div key={i} className="nrc-metric-strip-item" style={{ gap: 8 }}>
                <div className="skeleton-box" style={{ width: 52, height: 11, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: 38, height: 20, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: '100%', height: 4, borderRadius: 99 }} />
              </div>
            ))}
          </div>
        </div>

        {/* Week strip card */}
        <div className="nutrition-glass-card">
          <div className="nrc-week-strip" style={{ margin: 0, padding: 0, border: 'none' }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="nrc-week-day">
                <div className="skeleton-box" style={{ width: 14, height: 10, borderRadius: 4 }} />
                <div className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
              </div>
            ))}
          </div>
        </div>

        {/* Meals card */}
        <div className="nutrition-glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="skeleton-box" style={{ width: 136, height: 18, borderRadius: 6 }} />
          {[1, 2, 3, 4].map(i => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="skeleton-box" style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton-box" style={{ width: '48%', height: 14, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: '72%', height: 11, borderRadius: 6 }} />
              </div>
              <div className="skeleton-box" style={{ width: 30, height: 30, borderRadius: '50%' }} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === 'exercises') {
    return (
      <div className="dash-section exercises-list-card" aria-busy="true" aria-label="Cargando ejercicios">
        {[1, 2, 3, 4, 5, 6, 7].map(i => (
          <div key={i} className="exercise-list-row" style={{ cursor: 'default' }}>
            <div className="skeleton-box" style={{ width: 38, height: 38, borderRadius: '50%', flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="skeleton-box" style={{ width: `${52 + (i % 3) * 14}%`, height: 14, borderRadius: 6 }} />
              <div className="skeleton-box" style={{ width: 76, height: 11, borderRadius: 6 }} />
            </div>
            <div className="skeleton-box" style={{ width: 14, height: 14, borderRadius: 4 }} />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'routines') {
    return (
      <div className="bento-stack" aria-busy="true" aria-label="Cargando rutinas">
        <div className="skeleton-box" style={{ width: '100%', height: 48, borderRadius: 999 }} />
        <div className="nrc-program-card" style={{ padding: 22, minHeight: 320, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div className="skeleton-box" style={{ width: 128, height: 24, borderRadius: 99 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton-box" style={{ width: '78%', height: 26, borderRadius: 8 }} />
            <div style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="skeleton-box" style={{ width: 28, height: 28, borderRadius: '50%' }} />
              ))}
            </div>
            <div className="skeleton-box" style={{ width: '48%', height: 13, borderRadius: 6 }} />
            <div className="skeleton-box" style={{ width: '100%', height: 48, borderRadius: 999 }} />
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'workouts' || variant === 'detail') {
    return (
      <div className="bento-stack" aria-busy="true" aria-label="Cargando entrenamientos">
        <div className="nrc-metric-strip">
          {[1, 2, 3].map(i => (
            <div key={i} className="nrc-metric-strip-item is-kpi-card">
              <div className="nrc-metric-strip-head">
                <div className="skeleton-box" style={{ width: 52, height: 12, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: 16, height: 16, borderRadius: '50%' }} />
              </div>
              <div className="skeleton-box" style={{ width: 44, height: 20, borderRadius: 6 }} />
            </div>
          ))}
        </div>
        <div className="nrc-program-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="skeleton-box" style={{ width: 110, height: 12, borderRadius: 99 }} />
          <div className="skeleton-box" style={{ width: '75%', height: 24, borderRadius: 8 }} />
          <div className="skeleton-box" style={{ width: '48%', height: 13, borderRadius: 6 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="skeleton-box" style={{ flex: 1, height: 46, borderRadius: 999 }} />
            <div className="skeleton-box" style={{ width: 46, height: 46, borderRadius: 999 }} />
          </div>
        </div>
        <div className="dash-section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="skeleton-box" style={{ width: 140, height: 16, borderRadius: 6 }} />
          {[1, 2, 3].map(i => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="skeleton-box" style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton-box" style={{ width: '64%', height: 14, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: '44%', height: 11, borderRadius: 6 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === 'wellness') {
    return (
      <div className="bento-stack" aria-busy="true" aria-label="Cargando bienestar">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '12px 0' }}>
          <div className="skeleton-box" style={{ width: 144, height: 144, borderRadius: '50%' }} />
          <div className="skeleton-box" style={{ width: 220, height: 24, borderRadius: 8 }} />
          <div className="skeleton-box" style={{ width: 180, height: 13, borderRadius: 6 }} />
        </div>
        <div className="nrc-metric-strip">
          {[1, 2, 3].map(i => (
            <div key={i} className="nrc-metric-strip-item is-kpi-card">
              <div className="nrc-metric-strip-head">
                <div className="skeleton-box" style={{ width: 52, height: 12, borderRadius: 6 }} />
                <div className="skeleton-box" style={{ width: 16, height: 16, borderRadius: '50%' }} />
              </div>
              <div className="skeleton-box" style={{ width: 44, height: 20, borderRadius: 6 }} />
            </div>
          ))}
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="skeleton-box" style={{ width: 150, height: 16, borderRadius: 6 }} />
          <div className="skeleton-box" style={{ width: '100%', height: 72, borderRadius: 14 }} />
        </div>
      </div>
    )
  }

  // Default: dashboard / summary / progress
  return (
    <div className="bento-stack" aria-busy="true" aria-label="Cargando contenido">
      <div className="nrc-metric-grid2x2">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="nrc-metric-tile">
            <div className="nrc-metric-tile-head">
              <div className="skeleton-box" style={{ width: 68, height: 13, borderRadius: 6 }} />
              <div className="skeleton-box" style={{ width: 18, height: 18, borderRadius: '50%' }} />
            </div>
            <div className="skeleton-box" style={{ width: 54, height: 22, borderRadius: 6, marginTop: 10 }} />
            <div className="skeleton-box" style={{ width: 88, height: 11, borderRadius: 6, marginTop: 6 }} />
          </div>
        ))}
      </div>
      <div className="dash-section" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="skeleton-box" style={{ width: 160, height: 18, borderRadius: 6 }} />
        <div className="skeleton-box" style={{ width: '100%', height: 130, borderRadius: 16 }} />
      </div>
      <div className="dash-section" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="skeleton-box" style={{ width: 140, height: 16, borderRadius: 6 }} />
        <div className="skeleton-box" style={{ width: '100%', height: 14, borderRadius: 6 }} />
        <div className="skeleton-box" style={{ width: '82%', height: 14, borderRadius: 6 }} />
      </div>
    </div>
  )
}
