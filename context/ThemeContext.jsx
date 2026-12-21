'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

// Exact background hex matching globals.css --black and --header-bg
const THEME_COLORS = { light: '#F2F2F7', dark: '#000000' }

let lastAppliedMetaColor = null

export function setThemeColorMeta(color) {
  if (typeof document === 'undefined' || !color) return
  if (lastAppliedMetaColor === color) return
  lastAppliedMetaColor = color

  // Remove and recreate theme-color meta tags so iOS Safari / standalone PWA
  // immediately repaints the status bar to match the solid header in light & dark modes.
  document.querySelectorAll('meta[name="theme-color"]').forEach(el => el.remove())

  ;['', '(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'].forEach(media => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    if (media) meta.media = media
    meta.content = color
    document.head.appendChild(meta)
  })
}

export function getBaseThemeColor(themeName) {
  return themeName === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light
}

function applyThemeMeta(themeName) {
  if (typeof document === 'undefined') return

  const isDark = themeName === 'dark'
  const color = getBaseThemeColor(themeName)

  lastAppliedMetaColor = null
  setThemeColorMeta(color)

  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  document.documentElement.style.backgroundColor = color
  if (document.body) {
    document.body.style.backgroundColor = color
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved)
      }
    } catch {}
    setHydrated(true)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    if (hydrated) {
      try { localStorage.setItem('theme', theme) } catch {}
    }
    applyThemeMeta(theme)
  }, [theme, hydrated])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
