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

  // Safari on iOS updates the status bar most reliably when mutating a single
  // media-less <meta name="theme-color"> tag in place.
  const existing = Array.from(document.querySelectorAll('meta[name="theme-color"]'))
  if (existing.length > 1) {
    existing.slice(1).forEach(el => el.remove())
  }
  let meta = existing[0]
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  } else {
    meta.removeAttribute('media')
  }
  meta.setAttribute('content', color)
}

export function getBaseThemeColor(themeName) {
  return themeName === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light
}

function applyThemeMeta(themeName) {
  if (typeof document === 'undefined') return

  const isDark = themeName === 'dark'
  const color = getBaseThemeColor(themeName)

  // Force re-apply on explicit theme change
  lastAppliedMetaColor = null
  setThemeColorMeta(color)

  // 5. Set color-scheme on root element
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'

  // 6. Update canvas & overscroll colors on root and body
  document.documentElement.style.backgroundColor = color
  if (document.body) {
    document.body.style.backgroundColor = color
  }

  // 7. Keep black-translucent so iOS PWA extends the blurred header behind the status bar
  //    (iOS adapts status bar icon tint via theme-color + color-scheme)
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
