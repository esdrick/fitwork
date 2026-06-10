import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { authService } from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [serverError, setServerError] = useState(false)
  const fetchingProfile = useRef(false)
  const hasLoadedUser = useRef(false)

  const fetchProfileWithRetry = async (retries = 10, delayMs = 4000) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await authService.getMe()
      } catch (err) {
        if (i === retries - 1) throw err
        await new Promise(resolve => setTimeout(resolve, delayMs))
      }
    }
  }

  const retryAuth = async () => {
    if (fetchingProfile.current) return
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    fetchingProfile.current = true
    setServerError(false)
    setLoading(true)
    try {
      const profile = await fetchProfileWithRetry()
      hasLoadedUser.current = true
      setUser(profile)
    } catch (err) {
      console.error('[Auth] retryAuth failed:', err?.response?.status, err?.message)
      setServerError(true)
    } finally {
      fetchingProfile.current = false
      setLoading(false)
    }
  }

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
        setLoading(false)
        return
      }
      if (event === 'SIGNED_OUT') {
        hasLoadedUser.current = false
        setUser(null)
        setRecoveryMode(false)
        setServerError(false)
        setLoading(false)
        return
      }
      if (session) {
        if (fetchingProfile.current) return
        fetchingProfile.current = true
        const silentRefresh = hasLoadedUser.current
        if (!silentRefresh) setLoading(true)
        try {
          const profile = await fetchProfileWithRetry()
          hasLoadedUser.current = true
          setServerError(false)
          setUser(profile)
        } catch (err) {
          console.error('[Auth] getMe failed after retries:', err?.response?.status, err?.message)
          if (!silentRefresh) {
            // First load failed — server is likely sleeping, don't show Login
            setServerError(true)
          }
          // On silent refresh failure keep existing user — don't log them out
        } finally {
          fetchingProfile.current = false
          setLoading(false)
        }
      } else {
        setUser(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const login = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
  }

  const register = async ({ email, password, full_name }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name } },
    })
    if (error) throw new Error(error.message)
    if (!data.session) {
      throw new Error('CONFIRM_EMAIL')
    }
    // onAuthStateChange handles loading the profile
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  const sendPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    })
    if (error) throw new Error(error.message)
  }

  const updatePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw new Error(error.message)
    setRecoveryMode(false)
    await supabase.auth.signOut()
    setUser(null)
  }

  const updateUser = async (data) => {
    const updated = await authService.updateMe(data)
    setUser(updated)
    return updated
  }

  const deleteAccount = async () => {
    await authService.deleteAccount()
    await supabase.auth.signOut()
    setUser(null)
  }

  const completeOnboarding = async (profileData) => {
    const updated = await authService.updateMe({ ...profileData, onboarding_completed: true })
    setUser(updated)
  }

  return (
    <AuthContext.Provider value={{
      user,
      login,
      register,
      logout,
      updateUser,
      deleteAccount,
      completeOnboarding,
      sendPasswordReset,
      updatePassword,
      isAuthenticated: !!user,
      recoveryMode,
      loading,
      serverError,
      retryAuth,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
