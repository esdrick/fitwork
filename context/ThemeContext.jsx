'use client'

import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

// Exact background hex matching globals.css --black and --header-bg
const THEME_COLORS = { light: '#FFFFFF', dark: '#000000' }

let lastAppliedMetaColor = null

export function setThemeColorMeta(color) {
  if (typeof document === 'undefined' || !color) return
  if (lastAppliedMetaColor === color) return
  lastAppliedMetaColor = color

  // 1. Remove all existing theme-color meta tags so iOS WebKit fully re-evaluates
  document.querySelectorAll('meta[name="theme-color"]').forEach(el => el.remove())

  // 2. Generic meta theme-color
  const metaGeneric = document.createElement('meta')
  metaGeneric.name = 'theme-color'
  metaGeneric.content = color
  document.head.appendChild(metaGeneric)

  // 3. Light scheme override for Safari
  const metaLight = document.createElement('meta')
  metaLight.name = 'theme-color'
  metaLight.media = '(prefers-color-scheme: light)'
  metaLight.content = color
  document.head.appendChild(metaLight)

  // 4. Dark scheme override for Safari (forces Safari in iOS dark mode to respect app light mode)
  const metaDark = document.createElement('meta')
  metaDark.name = 'theme-color'
  metaDark.media = '(prefers-color-scheme: dark)'
  metaDark.content = color
  document.head.appendChild(metaDark)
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

  // 7. Ensure status-bar-style is ALWAYS 'default'
  // 'default' allows iOS to paint the theme-color background dynamically with correct light/dark icon contrast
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
