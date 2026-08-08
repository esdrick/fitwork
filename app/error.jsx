'use client'

import { useEffect } from 'react'
import { Dumbbell, AlertTriangle, RefreshCw } from 'lucide-react'

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error('[FitWork App Error]:', error)
  }, [error])

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      color: 'var(--white)',
    }}>
      <div className="card" style={{ maxWidth: '440px', width: '100%', textAlign: 'center', padding: '32px 24px' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: 'rgba(192,57,43,0.15)',
          border: '1px solid rgba(192,57,43,0.3)',
          marginBottom: '20px',
          color: '#e57373',
        }}>
          <AlertTriangle size={32} />
        </div>

        <div style={{ fontFamily: 'var(--font-display)', fontSize: '24px', letterSpacing: '2px', color: 'var(--white)', marginBottom: '8px' }}>
          {error?.message?.toLowerCase().includes('fetch') || error?.message?.toLowerCase().includes('network') ? 'CONEXIÓN NO DISPONIBLE' : 'ERROR EN LA APLICACIÓN'}
        </div>

        <p style={{ fontSize: '13px', color: 'var(--gray-400)', lineHeight: '1.6', marginBottom: '20px' }}>
          Ocurrió un error inesperado al procesar la aplicación.
        </p>

        {error?.message && (
          <div style={{
            background: 'var(--gray-800)',
            border: '1px solid var(--gray-700)',
            borderRadius: 'var(--radius-sm)',
            padding: '10px 14px',
            fontSize: '12px',
            color: 'var(--gray-300)',
            fontFamily: 'monospace',
            marginBottom: '24px',
            wordBreak: 'break-word',
            textAlign: 'left',
          }}>
            {error.message}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            onClick={() => reset()}
            className="btn"
            style={{ width: '100%' }}
          >
            <RefreshCw size={16} /> Reintentar Conexión
          </button>
          
          <button
            onClick={() => window.location.reload()}
            className="btn-secondary"
            style={{ width: '100%' }}
          >
            Recargar Página
          </button>
        </div>
      </div>
    </div>
  )
}
