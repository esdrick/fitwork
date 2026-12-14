'use client'

import { Dumbbell } from 'lucide-react'
import { useHeaderCollapse } from '@/hooks/useHeaderCollapse'

export default function AppHeader({ left, right, onLogoClick }) {
  const collapsed = useHeaderCollapse()

  return (
    <header className={`app-header ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="app-header-row">
        <div className="app-header-brand">{left}</div>
        <button
          type="button"
          onClick={onLogoClick}
          className="app-logo-center"
          title="Ir al inicio"
          aria-label="Ir al inicio"
        >
          <Dumbbell className="w-6 h-6" />
        </button>
        <div className="app-header-actions">{right}</div>
      </div>
    </header>
  )
}
