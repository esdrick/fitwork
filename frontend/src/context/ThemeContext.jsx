import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

const THEME_COLORS = { light: '#f8f9fa', dark: '#0a0a0a' }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'dark' } catch { return 'dark' }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme', theme) } catch {}
    const color = THEME_COLORS[theme] ?? THEME_COLORS.dark

    // Ensure root and body background-color are updated for iOS WebKit canvas
    document.documentElement.style.backgroundColor = color
    document.body.style.backgroundColor = color

    // Update meta theme-color directly so WebKit attribute observers catch the change
    let metaColor = document.querySelector('meta[name="theme-color"]')
    if (!metaColor) {
      metaColor = document.createElement('meta')
      metaColor.name = 'theme-color'
      metaColor.id = 'theme-color-meta'
      document.head.appendChild(metaColor)
    }
    metaColor.setAttribute('content', color)

    // Update meta apple-mobile-web-app-status-bar-style for iOS PWAs
    let metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    if (!metaStatus) {
      metaStatus = document.createElement('meta')
      metaStatus.name = 'apple-mobile-web-app-status-bar-style'
      document.head.appendChild(metaStatus)
    }
    metaStatus.setAttribute('content', theme === 'dark' ? 'black-translucent' : 'default')
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
