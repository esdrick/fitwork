import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { authService } from '../services/auth'

const AuthContext = createContext(null)
const SESSION_TIMEOUT_MS = 5000
const PROFILE_TIMEOUT_MS = 12000
const BOOT_TIMEOUT_MS = 25000

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))

const withTimeout = (promise, ms, message) => {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [serverError, setServerError] = useState(false)
  const fetchingProfile = useRef(false)
  const hasLoadedUser = useRef(false)
  const mounted = useRef(true)
  const loadedUserIdRef = useRef(null)

  const fetchProfileWithRetry = async (session, retries = 2, delayMs = 2000) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await withTimeout(
          authService.getMe({
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
          PROFILE_TIMEOUT_MS,
          'Profile request timed out'
        )
      } catch (err) {
        if (i === retries - 1) throw err
        await wait(delayMs)
      }
    }
  }

  const getSessionWithTimeout = () => withTimeout(
    supabase.auth.getSession(),
    SESSION_TIMEOUT_MS,
    'Supabase session timed out'
  )

  const loadSessionProfile = async (session, { silent = false } = {}) => {
    fetchingProfile.current = true
    if (!silent) setLoading(true)
    try {
      const profile = await fetchProfileWithRetry(session)
      if (!mounted.current) return
      hasLoadedUser.current = true
      loadedUserIdRef.current = session?.user?.id ?? null
      setServerError(false)
      setUser(profile)
    } catch (err) {
      console.error('[Auth] getMe failed after retries:', err?.response?.status, err?.message)
      if (!silent) {
        // First load failed: the API server is likely sleeping or unreachable.
        setServerError(true)
      }
    } finally {
      fetchingProfile.current = false
      if (!silent && mounted.current) setLoading(false)
    }
  }

  const retryAuth = async () => {
    if (fetchingProfile.current) return
    setServerError(false)
    setLoading(true)
    try {
      const { data: { session } } = await getSessionWithTimeout()
      if (!session) {
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        setUser(null)
        setLoading(false)
        return
      }
      await loadSessionProfile(session)
    } catch (err) {
      console.error('[Auth] retryAuth failed:', err?.message)
      setServerError(true)
      setLoading(false)
    }
  }

  useEffect(() => {
    mounted.current = true

    const bootTimer = window.setTimeout(() => {
      if (!hasLoadedUser.current && mounted.current) {
        console.error('[Auth] boot timed out')
        setServerError(true)
        setLoading(false)
      }
    }, BOOT_TIMEOUT_MS)

    const handleSession = async (session, { silent = false } = {}) => {
      if (session) {
        if (fetchingProfile.current) return
        await loadSessionProfile(session, { silent })
        window.clearTimeout(bootTimer)
      } else {
        window.clearTimeout(bootTimer)
        hasLoadedUser.current = false
        setUser(null)
        setServerError(false)
        setLoading(false)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        window.clearTimeout(bootTimer)
        setRecoveryMode(true)
        setLoading(false)
        return
      }
      if (event === 'SIGNED_OUT') {
        window.clearTimeout(bootTimer)
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        setUser(null)
        setRecoveryMode(false)
        setServerError(false)
        setLoading(false)
        return
      }
      // If a different account logged in externally (e.g. browser tab), reset state so the
      // new session loads visibly instead of being silently broken with the wrong user's data
      const incomingUserId = session?.user?.id
      const userSwitched = hasLoadedUser.current && loadedUserIdRef.current && incomingUserId && loadedUserIdRef.current !== incomingUserId
      if (userSwitched) {
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        setUser(null)
      }
      await handleSession(session, { silent: hasLoadedUser.current })
    })

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await getSessionWithTimeout()
        await handleSession(session)
      } catch (err) {
        window.clearTimeout(bootTimer)
        console.error('[Auth] initial session failed:', err?.message)
        setServerError(true)
        setLoading(false)
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && hasLoadedUser.current && !fetchingProfile.current) {
        getSessionWithTimeout()
          .then(({ data: { session } }) => handleSession(session, { silent: true }))
          .catch(err => console.error('[Auth] visibility refresh failed:', err?.message))
      }
    }

    initializeAuth()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleVisibilityChange)

    return () => {
      mounted.current = false
      window.clearTimeout(bootTimer)
      subscription.unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleVisibilityChange)
    }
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
