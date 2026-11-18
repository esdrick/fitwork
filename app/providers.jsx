'use client'

import { AuthProvider } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeContext'
import ModalScrollLockManager from '@/components/ModalScrollLockManager'

export function Providers({ children }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ModalScrollLockManager />
        {children}
      </AuthProvider>
    </ThemeProvider>
  )
}
