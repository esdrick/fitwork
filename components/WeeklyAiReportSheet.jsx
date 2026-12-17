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
        <Drawer.Content
          className="ai-report-sheet-content ios26-sheet ai-report-sheet-full"
          aria-describedby={undefined}
        >
          {/* iOS 26 Top Bar — 44px Liquid Glass X on top-left */}
          <div className="ios26-sheet-topbar">
            <button
              type="button"
              className="ios26-sheet-glass-btn"
              onClick={onClose}
              aria-label="Cerrar"
            >
              <X size={20} strokeWidth={2} />
            </button>
            <span
              className="sheet-meta-tag"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 12px',
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--gold)',
              }}
            >
              <Sparkles size={13} strokeWidth={2} /> FitCoach IA
            </span>
          </div>

          <div className="ios26-sheet-header" style={{ padding: '4px 4px 16px', textAlign: 'left' }}>
            <Drawer.Title className="ios26-sheet-title" style={{ fontSize: 28 }}>
              Informe de rendimiento
            </Drawer.Title>
            <p className="ios26-sheet-subtitle" style={{ fontSize: 14, marginTop: 4 }}>
              Análisis semanal de cargas, balance y adherencia
            </p>
          </div>

          <div className="ai-report-sheet-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 28 }}>
              {display.strengthAnalysis && (
                <div>
                  <div className="ai-report-sec-head">
                    <Dumbbell size={14} strokeWidth={2} style={{ color: 'var(--green)' }} />
                    <span>Fuerza, volumen y balance</span>
                  </div>
                  <div className="sheet-inner-card" style={{ padding: '14px 16px' }}>
                    <p className="ai-report-body-text">
                      {display.strengthAnalysis}
                    </p>
                  </div>
                </div>
              )}

              {display.cardioAnalysis && (
                <div>
                  <div className="ai-report-sec-head">
                    <Flame size={14} strokeWidth={2} style={{ color: 'var(--gold)' }} />
                    <span>Cardio y actividades extra</span>
                  </div>
                  <div className="sheet-inner-card" style={{ padding: '14px 16px' }}>
                    <p className="ai-report-body-text">
                      {display.cardioAnalysis}
                    </p>
                  </div>
                </div>
              )}

              {Array.isArray(display.risksAndGaps) && display.risksAndGaps.length > 0 && (
                <div>
                  <div className="ai-report-sec-head">
                    <AlertTriangle size={14} strokeWidth={2} style={{ color: 'var(--amber)' }} />
                    <span>Alertas y puntos a corregir</span>
                  </div>
                  <div className="sheet-inner-card ai-report-list-card">
                    {display.risksAndGaps.map((risk, idx) => (
                      <div key={idx} className="ai-report-list-row">
                        <span className="ai-report-dot" style={{ background: 'var(--amber)' }} />
                        <span className="ai-report-row-text">{risk}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(display.highlights) && display.highlights.length > 0 && (
                <div>
                  <div className="ai-report-sec-head">
                    <CheckCircle2 size={14} strokeWidth={2} style={{ color: 'var(--green)' }} />
                    <span>Logros y métricas destacadas</span>
                  </div>
                  <div className="sheet-inner-card ai-report-list-card">
                    {display.highlights.map((item, idx) => (
                      <div key={idx} className="ai-report-list-row">
                        <span className="ai-report-dot" style={{ background: 'var(--green)' }} />
                        <span className="ai-report-row-text">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(display.recommendations) && display.recommendations.length > 0 && (
                <div>
                  <div className="ai-report-sec-head">
                    <Target size={14} strokeWidth={2} style={{ color: 'var(--gold)' }} />
                    <span>Plan de acción</span>
                  </div>
                  <div className="sheet-inner-card ai-report-list-card">
                    {display.recommendations.map((rec, idx) => (
                      <div key={idx} className="ai-report-list-row">
                        <span className="ai-report-step-num">{idx + 1}</span>
                        <span className="ai-report-row-text">{rec}</span>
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
