'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

const THEME_COLORS = { light: '#f5f3ee', dark: '#0a0a0a' }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('dark')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('theme') || 'dark'
      setTheme(saved)
    } catch {}
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch {}
    const color = THEME_COLORS[theme] ?? THEME_COLORS.dark
    const existing = document.querySelector('meta[name="theme-color"]')
    if (existing) existing.remove()
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.id = 'theme-color-meta'
    meta.content = color
    document.head.appendChild(meta)
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
