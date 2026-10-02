'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

const THEME_COLORS = { light: '#ffffff', dark: '#0a0a0a' }

function applyThemeMeta(color) {
  if (typeof document === 'undefined') return

  // Remove all existing theme-color meta tags
  document.querySelectorAll('meta[name="theme-color"]').forEach(el => el.remove())

  // 1. Generic meta theme-color
  const metaGeneric = document.createElement('meta')
  metaGeneric.name = 'theme-color'
  metaGeneric.content = color
  document.head.appendChild(metaGeneric)

  // 2. Light scheme override for Safari
  const metaLight = document.createElement('meta')
  metaLight.name = 'theme-color'
  metaLight.media = '(prefers-color-scheme: light)'
  metaLight.content = color
  document.head.appendChild(metaLight)

  // 3. Dark scheme override for Safari (forces Safari in iOS dark mode to respect app light mode)
  const metaDark = document.createElement('meta')
  metaDark.name = 'theme-color'
  metaDark.media = '(prefers-color-scheme: dark)'
  metaDark.content = color
  document.head.appendChild(metaDark)

  // 4. Update canvas & overscroll colors
  document.documentElement.style.backgroundColor = color
  if (document.body) {
    document.body.style.backgroundColor = color
  }

  // 5. Ensure status-bar-style is 'default'
  let metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (!metaStatus) {
    metaStatus = document.createElement('meta')
    metaStatus.name = 'apple-mobile-web-app-status-bar-style'
    document.head.appendChild(metaStatus)
  }
  metaStatus.setAttribute('content', 'default')
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'dark' } catch { return 'dark' }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch {}
    const color = THEME_COLORS[theme] ?? THEME_COLORS.dark
    applyThemeMeta(color)
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
