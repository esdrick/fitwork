'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

// Exact background hex matching globals.css --black and --header-bg
const THEME_COLORS = { light: '#f6f7f9', dark: '#09090b' }

function applyThemeMeta(themeName) {
  if (typeof document === 'undefined') return

  const isDark = themeName === 'dark'
  const color = isDark ? THEME_COLORS.dark : THEME_COLORS.light

  // 1. Mutate existing theme-color meta tags without deleting them so WebKit keeps observing
  let metaGeneric = document.querySelector('meta[name="theme-color"]:not([media])')
  if (!metaGeneric) {
    metaGeneric = document.createElement('meta')
    metaGeneric.name = 'theme-color'
    document.head.appendChild(metaGeneric)
  }
  metaGeneric.setAttribute('content', color)

  let metaDark = document.querySelector('meta[name="theme-color"][media*="dark"]')
  if (!metaDark) {
    metaDark = document.createElement('meta')
    metaDark.name = 'theme-color'
    metaDark.media = '(prefers-color-scheme: dark)'
    document.head.appendChild(metaDark)
  }
  metaDark.setAttribute('content', color)

  let metaLight = document.querySelector('meta[name="theme-color"][media*="light"]')
  if (!metaLight) {
    metaLight = document.createElement('meta')
    metaLight.name = 'theme-color'
    metaLight.media = '(prefers-color-scheme: light)'
    document.head.appendChild(metaLight)
  }
  metaLight.setAttribute('content', color)

  // 2. Set color-scheme on root element
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'

  // 3. Update canvas & overscroll colors to match header exactly
  document.documentElement.style.backgroundColor = color
  if (document.body) {
    document.body.style.backgroundColor = color
  }

  // 4. Update apple-mobile-web-app-status-bar-style:
  // 'default' = black text/icons on light background
  // 'black-translucent' = white text/icons on dark background
  let metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (!metaStatus) {
    metaStatus = document.createElement('meta')
    metaStatus.name = 'apple-mobile-web-app-status-bar-style'
    document.head.appendChild(metaStatus)
  }
  metaStatus.setAttribute('content', isDark ? 'black-translucent' : 'default')
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'dark' } catch { return 'dark' }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch {}
    applyThemeMeta(theme)
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
