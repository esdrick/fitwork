'use client'

import React from 'react'
import { AlertCircle } from 'lucide-react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null, showDetails: false }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[FitWork ErrorBoundary Caught]:', error, errorInfo)
    this.setState({ errorInfo })
  }

  handleReload = () => {
    window.location.href = '/'
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, showDetails: false })
  }

  render() {
    if (this.state.hasError) {
      const msg = this.state.error ? (this.state.error.message || String(this.state.error)) : ''
      return (
        <div style={{
          minHeight: '100dvh',
          background: 'var(--black, #000000)',
          color: 'var(--white, #ffffff)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 28px',
          boxSizing: 'border-box',
          textAlign: 'center',
          position: 'relative',
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            maxWidth: '300px',
            width: '100%',
          }}>
            <div style={{
              color: 'var(--gray-500, #636366)',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <AlertCircle size={44} strokeWidth={1.5} />
            </div>

            <h1 style={{
              fontFamily: 'var(--font-display)',
              fontSize: '20px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              lineHeight: 1.25,
              color: 'var(--white)',
              margin: '0 0 6px',
            }}>
              No se pudo cargar
            </h1>

            <p style={{
              fontSize: '15px',
              color: 'var(--gray-400, #8E8E93)',
              lineHeight: 1.4,
              margin: '0 0 24px',
              maxWidth: '260px',
            }}>
              Ha ocurrido un problema inesperado. Tu progreso está a salvo.
            </p>

            <button
              type="button"
              onClick={this.handleReset}
              style={{
                height: '40px',
                padding: '0 24px',
                borderRadius: '9999px',
                border: 'none',
                background: 'var(--surface-subtle, rgba(255, 255, 255, 0.12))',
                color: 'var(--white)',
                fontSize: '15px',
                fontWeight: 600,
                letterSpacing: '-0.01em',
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              Reintentar
            </button>

            <button
              type="button"
              onClick={this.handleReload}
              style={{
                marginTop: '12px',
                background: 'none',
                border: 'none',
                padding: '6px 12px',
                color: 'var(--gold, #FDD209)',
                fontSize: '15px',
                fontWeight: 500,
                letterSpacing: '-0.01em',
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              Volver al inicio
            </button>
          </div>

          {msg && (
            <div style={{
              position: 'absolute',
              bottom: 'max(24px, env(safe-area-inset-bottom))',
              left: '24px',
              right: '24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}>
              {this.state.showDetails && (
                <div style={{
                  marginBottom: '10px',
                  maxWidth: '320px',
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  fontSize: '11px',
                  color: 'var(--gray-400, #8E8E93)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  textAlign: 'left',
                  wordBreak: 'break-word',
                  lineHeight: 1.4,
                }}>
                  {msg}
                </div>
              )}
              <button
                type="button"
                onClick={() => this.setState(prev => ({ showDetails: !prev.showDetails }))}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--gray-600, #48484A)',
                  fontSize: '12px',
                  fontWeight: 400,
                  cursor: 'pointer',
                  padding: '6px 10px',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {this.state.showDetails ? 'Ocultar detalles' : 'Detalles'}
              </button>
            </div>
          )}
        </div>
      )
    }
    return this.props.children
  }
}
