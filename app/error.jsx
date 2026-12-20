'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, WifiOff, RotateCw, ChevronDown } from 'lucide-react'

export default function GlobalError({ error, reset }) {
  const [showDetails, setShowDetails] = useState(false)

  useEffect(() => {
    console.error('[FitWork App Error]:', error)
  }, [error])

  const msg = String(error?.message || '')
  const isNetworkError = /fetch|network|offline|internet|failed to load/i.test(msg)

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'var(--black, #000000)',
      color: 'var(--white, #ffffff)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      boxSizing: 'border-box',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '360px',
        borderRadius: '28px',
        padding: '28px 22px 22px',
        textAlign: 'center',
        background: 'var(--glass-surface, rgba(28, 28, 32, 0.78))',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid var(--card-border, rgba(255, 255, 255, 0.12))',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 18px 40px -8px rgba(0, 0, 0, 0.5)',
      }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '52px',
          height: '52px',
          borderRadius: '16px',
          background: isNetworkError ? 'rgba(255, 159, 10, 0.14)' : 'rgba(255, 69, 58, 0.14)',
          border: isNetworkError ? '1px solid rgba(255, 159, 10, 0.24)' : '1px solid rgba(255, 69, 58, 0.24)',
          color: isNetworkError ? '#FF9F0A' : '#FF453A',
          marginBottom: '16px',
        }}>
          {isNetworkError ? <WifiOff size={24} strokeWidth={1.9} /> : <AlertCircle size={24} strokeWidth={1.9} />}
        </div>

        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize: '20px',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          lineHeight: 1.2,
          color: 'var(--white)',
          margin: '0 0 8px',
        }}>
          {isNetworkError ? 'Sin conexión' : 'Algo no salió bien'}
        </h1>

        <p style={{
          fontSize: '14px',
          color: 'var(--gray-400, #8E8E93)',
          lineHeight: 1.45,
          margin: '0 0 22px',
        }}>
          {isNetworkError
            ? 'Comprueba tu conexión a internet e inténtalo de nuevo.'
            : 'No se pudo cargar esta pantalla. Tus datos guardados están a salvo.'}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              width: '100%',
              height: '46px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--gold, #FDD209)',
              color: 'var(--btn-text, #000000)',
              fontSize: '15px',
              fontWeight: 600,
              letterSpacing: '-0.01em',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              cursor: 'pointer',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <RotateCw size={15} strokeWidth={2.2} />
            <span>Reintentar</span>
          </button>

          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              width: '100%',
              height: '46px',
              borderRadius: '9999px',
              border: '1px solid var(--card-border, rgba(255, 255, 255, 0.12))',
              background: 'var(--surface-subtle, rgba(255, 255, 255, 0.08))',
              color: 'var(--white)',
              fontSize: '15px',
              fontWeight: 600,
              letterSpacing: '-0.01em',
              cursor: 'pointer',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            Volver al inicio
          </button>
        </div>

        {msg && (
          <div style={{ marginTop: '16px' }}>
            <button
              type="button"
              onClick={() => setShowDetails(prev => !prev)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gray-500, #6E6E73)',
                fontSize: '12px',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
                padding: '4px 8px',
              }}
            >
              <span>Detalles técnicos</span>
              <ChevronDown
                size={13}
                style={{
                  transform: showDetails ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </button>

            {showDetails && (
              <div style={{
                marginTop: '8px',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'rgba(0, 0, 0, 0.25)',
                border: '1px solid var(--card-border, rgba(255, 255, 255, 0.08))',
                fontSize: '11px',
                color: 'var(--gray-400)',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                textAlign: 'left',
                wordBreak: 'break-word',
                lineHeight: 1.45,
              }}>
                {msg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
