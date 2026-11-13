'use client'

import React from 'react'
import { Dumbbell, RefreshCw, Home, AlertTriangle } from 'lucide-react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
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
    this.setState({ hasError: false, error: null, errorInfo: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: 'var(--black, #0a0a0a)',
          color: 'var(--white, #f5f4f0)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 20px',
          fontFamily: "'DM Sans', sans-serif",
          boxSizing: 'border-box',
          textAlign: 'center'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'rgba(var(--gold-rgb), 0.12)',
            border: '1px solid rgba(var(--gold-rgb), 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '20px',
            color: 'var(--gold, #fdd209)'
          }}>
            <Dumbbell size={32} />
          </div>

          <div style={{
            fontFamily: 'var(--font-display)',
            fontSize: '26px',
            fontWeight: 800,
            letterSpacing: '-0.5px',
            color: 'var(--white, #ffffff)',
            marginBottom: '8px'
          }}>
            FitWork
          </div>

          <p style={{
            fontSize: '14px',
            color: 'var(--gray-300, #bbbbbb)',
            maxWidth: '340px',
            lineHeight: 1.5,
            marginBottom: '20px'
          }}>
            Se ha producido un error al cargar esta pantalla.
          </p>

          {this.state.error && (
            <div style={{
              background: 'rgba(22, 22, 26, 0.8)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              padding: '12px',
              maxWidth: '360px',
              width: '100%',
              fontSize: '11px',
              color: '#ff8a80',
              fontFamily: 'monospace',
              textAlign: 'left',
              overflowX: 'auto',
              marginBottom: '24px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}>
              {this.state.error.message || String(this.state.error)}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '280px' }}>
            <button
              onClick={this.handleReload}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'var(--gold, #fdd209)',
                color: 'var(--btn-text)',
                border: 'none',
                fontWeight: 700,
                fontSize: '13px',
                letterSpacing: '0.8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <RefreshCw size={16} /> REINICIAR APP
            </button>
            <button
              onClick={this.handleReset}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'var(--surface-subtle)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <Home size={16} /> Intentar de nuevo
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
