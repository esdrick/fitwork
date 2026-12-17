'use client'

import { MotionConfig } from 'framer-motion'
import { AuthProvider } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeContext'
import ModalScrollLockManager from '@/components/ModalScrollLockManager'

export function Providers({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <ModalScrollLockManager />
          {children}
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
