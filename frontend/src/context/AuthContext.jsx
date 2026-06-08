import React, { createContext, useContext, useState, useEffect } from 'react'
import { authService } from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      authService.getMe()
        .then(userData => {
          setUser(userData)
        })
        .catch(() => {
          localStorage.removeItem('token')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (username, password) => {
    const response = await authService.login(username, password)
    localStorage.setItem('token', response.access_token)
    const userData = await authService.getMe()
    setUser(userData)
    return userData
  }

  const register = async (userData) => {
    const newUser = await authService.register(userData)
    // Auto-login después de registro
    await login(userData.username, userData.password)
    return newUser
  }

  const logout = () => {
    localStorage.removeItem('token')
    setUser(null)
  }

  const updateUser = async (data) => {
    const updated = await authService.updateMe(data)
    setUser(updated)
    return updated
  }

  const deleteAccount = async (password) => {
    await authService.deleteAccount(password)
    localStorage.removeItem('token')
    setUser(null)
  }

  const completeOnboarding = async (profileData) => {
    const updated = await authService.updateMe({ ...profileData, onboarding_completed: true })
    setUser(updated)
  }

  const value = {
    user,
    login,
    register,
    logout,
    updateUser,
    deleteAccount,
    completeOnboarding,
    isAuthenticated: !!user,
    loading,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
