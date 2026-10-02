import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

const THEME_COLORS = { light: '#ffffff', dark: '#0a0a0a' }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'dark' } catch { return 'dark' }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch {}
    const color = THEME_COLORS[theme] ?? THEME_COLORS.dark

    // Ensure root and body background-color are updated for iOS WebKit canvas & overscroll
    document.documentElement.style.backgroundColor = color
    document.body.style.backgroundColor = color

    // Remove any existing theme-color meta tags so Safari doesn't keep stale media query overrides
    const existingMetas = document.querySelectorAll('meta[name="theme-color"]')
    existingMetas.forEach(el => el.remove())

    // Create fresh meta theme-color tag
    const metaColor = document.createElement('meta')
    metaColor.name = 'theme-color'
    metaColor.id = 'theme-color-meta'
    metaColor.content = color
    document.head.appendChild(metaColor)

    // Ensure status-bar-style is 'default' so iOS applies theme-color dynamically with light/dark icons
    let metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    if (!metaStatus) {
      metaStatus = document.createElement('meta')
      metaStatus.name = 'apple-mobile-web-app-status-bar-style'
      document.head.appendChild(metaStatus)
    }
    metaStatus.setAttribute('content', 'default')
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
