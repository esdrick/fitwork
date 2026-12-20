'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

// Exact background hex matching globals.css --black and --header-bg
const THEME_COLORS = { light: '#F2F2F7', dark: '#000000' }

export function setThemeColorMeta() {
  if (typeof document === 'undefined') return
  // On iOS 26+ Safari, injecting <meta name="theme-color"> overrides native Liquid Glass
  // edge sampling and can lock top/bottom browser chrome into a solid bar. Keep theme-color
  // absent so Safari natively blurs and adapts to html/body backgroundColor + colorScheme.
  document.querySelectorAll('meta[name="theme-color"]').forEach(el => el.remove())
}

export function getBaseThemeColor(themeName) {
  return themeName === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light
}

function applyThemeMeta(themeName) {
  if (typeof document === 'undefined') return

  const isDark = themeName === 'dark'
  const color = getBaseThemeColor(themeName)

  setThemeColorMeta()

  // Set color-scheme and solid root backgrounds so iOS 26 Safari Liquid Glass
  // samples the exact light/dark canvas and adapts status-bar text contrast automatically.
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  document.documentElement.style.backgroundColor = color
  if (document.body) {
    document.body.style.backgroundColor = color
  }

  let metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (!metaStatus) {
    metaStatus = document.createElement('meta')
    metaStatus.name = 'apple-mobile-web-app-status-bar-style'
    document.head.appendChild(metaStatus)
  }
  metaStatus.setAttribute('content', 'black-translucent')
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
