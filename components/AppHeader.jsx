'use client'

import { Dumbbell } from 'lucide-react'
import { motion } from 'framer-motion'
import { useHeaderCollapse } from '@/hooks/useHeaderCollapse'
import { SPRING_PRESS } from '@/lib/motion'

export default function AppHeader({ left, right, onLogoClick }) {
  const collapsed = useHeaderCollapse()

  return (
    <header className={`app-header ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="app-header-row">
        <div className="app-header-brand">{left}</div>
        <motion.button
          type="button"
          onClick={onLogoClick}
          className="app-logo-center"
          title="Ir al inicio"
          aria-label="Ir al inicio"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.90 }}
          transition={SPRING_PRESS}
        >
          <Dumbbell className="w-6 h-6" />
        </motion.button>
        <div className="app-header-actions">{right}</div>
      </div>
    </header>
  )
}
