'use client'

import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import {
  X,
  Sparkles,
  Dumbbell,
  Flame,
  AlertTriangle,
  CheckCircle2,
  Target,
} from 'lucide-react'

// `aiAnalysis` goes null while the parent refetches (new week, forced refresh),
// but vaul needs a render or two with the old content still in place to play
// its slide-down exit animation — so the last non-null analysis stays cached
// and is shown while `open` (derived by the parent) is already false.
export default function WeeklyAiReportSheet({ open, onClose, aiAnalysis }) {
  const [cached, setCached] = useState(aiAnalysis)

  useEffect(() => {
    if (aiAnalysis) setCached(aiAnalysis)
  }, [aiAnalysis])

  const display = aiAnalysis || cached
  if (!display) return null

  return (
    <Drawer.Root open={open} onOpenChange={(next) => { if (!next) onClose?.() }}>
      <Drawer.Portal>
        <Drawer.Overlay className="ai-report-sheet-overlay" />
        <Drawer.Content className="ai-report-sheet-content" aria-describedby={undefined}>
          <div className="ai-report-sheet-handle-bar"><div className="ai-report-sheet-handle" /></div>
          <button type="button" className="ai-report-sheet-close" onClick={onClose} aria-label="Cerrar">
            <X size={16} strokeWidth={1.75} />
          </button>

          <div className="ai-report-sheet-header">
            <Sparkles size={16} style={{ color: 'var(--gold)' }} />
            <Drawer.Title className="ai-report-sheet-title">Informe de rendimiento</Drawer.Title>
          </div>

          <div className="ai-report-sheet-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {display.strengthAnalysis && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--white)', marginBottom: 3 }}>
                    <Dumbbell size={13} style={{ color: 'var(--green)' }} />
                    Fuerza, volumen y balance
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--gray-400)', lineHeight: 1.55 }}>
                    {display.strengthAnalysis}
                  </p>
                </div>
              )}

              {display.cardioAnalysis && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--white)', marginBottom: 3 }}>
                    <Flame size={13} style={{ color: 'var(--gold)' }} />
                    Cardio y actividades extra
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--gray-400)', lineHeight: 1.55 }}>
                    {display.cardioAnalysis}
                  </p>
                </div>
              )}

              {Array.isArray(display.risksAndGaps) && display.risksAndGaps.length > 0 && (
                <div style={{ paddingTop: 10, borderTop: '1px solid var(--card-border)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                    Alertas y puntos a corregir
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {display.risksAndGaps.map((risk, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12.5, color: 'var(--gray-300)', lineHeight: 1.45 }}>
                        <AlertTriangle size={13} style={{ color: '#F59E0B', flexShrink: 0, marginTop: 2 }} />
                        <span>{risk}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(display.highlights) && display.highlights.length > 0 && (
                <div style={{ paddingTop: 10, borderTop: '1px solid var(--card-border)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                    Logros y métricas destacadas
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {display.highlights.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12.5, color: 'var(--gray-300)', lineHeight: 1.45 }}>
                        <CheckCircle2 size={13} style={{ color: 'var(--green)', flexShrink: 0, marginTop: 2 }} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(display.recommendations) && display.recommendations.length > 0 && (
                <div style={{ paddingTop: 10, borderTop: '1px solid var(--card-border)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                    Plan de acción
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {display.recommendations.map((rec, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12.5, color: 'var(--white)', lineHeight: 1.45 }}>
                        <Target size={13} style={{ color: 'var(--gold)', flexShrink: 0, marginTop: 2 }} />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
