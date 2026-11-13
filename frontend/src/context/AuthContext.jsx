import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { authService } from '../services/auth'

const AuthContext = createContext(null)
const SESSION_TIMEOUT_MS = 10000
const PROFILE_TIMEOUT_MS = 12000
const BOOT_TIMEOUT_MS = 25000
const USER_CACHE_KEY = 'fitwork_user_cache'

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))

const withTimeout = (promise, ms, message) => {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const readUserCache = () => {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

const writeUserCache = (user) => {
  try {
    if (user) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user))
    else localStorage.removeItem(USER_CACHE_KEY)
  } catch {}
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

  const getSessionWithTimeout = () => {
    try {
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('fitwork_local_token') : null
      if (localToken && localToken.startsWith('local-dev:')) {
        const email = localToken.split('local-dev:', 1)[1] || 'demo@fitwork.local'
        return Promise.resolve({
          data: {
            session: {
              access_token: localToken,
              user: { id: `local-${email}`, email }
            }
          },
          timedOut: false,
        })
      }
    } catch {}

    return withTimeout(
      supabase.auth.getSession(),
      SESSION_TIMEOUT_MS,
      'Supabase session timed out'
    ).then((res) => ({
      ...res,
      timedOut: false,
    })).catch(err => {
      console.warn('[AuthContext] getSession warning:', err.message)
      return { data: { session: null }, timedOut: true }
    })
  }

  const loadSessionProfile = async (session, { silent = false } = {}) => {
    if (fetchingProfile.current && silent) return
    fetchingProfile.current = true
    if (!silent) setLoading(true)
    try {
      const profile = await fetchProfileWithRetry(session)
      if (!mounted.current) return
      hasLoadedUser.current = true
      loadedUserIdRef.current = session?.user?.id ?? null
      setServerError(false)
      writeUserCache(profile)
      setUser(profile)
    } catch (err) {
      console.error('[Auth] getMe failed after retries:', err?.response?.status, err?.message)
      if (!silent) {
        // Only show the server error screen if we have no cached user to fall back to.
        // If we have cached data, stay silent and let the app work offline.
        if (!readUserCache()) {
          setServerError(true)
        } else {
          setLoading(false)
        }
      }
    } finally {
      fetchingProfile.current = false
      if (!silent && mounted.current) setLoading(false)
    }
  }

  const handleSession = async (session, { silent = false, timedOut = false } = {}) => {
    if (session) {
      await loadSessionProfile(session, { silent })
    } else {
      if (timedOut) {
        const cached = readUserCache()
        if (hasLoadedUser.current || cached) {
          if (cached) {
            setUser(cached)
            hasLoadedUser.current = true
          }
          if (!silent && mounted.current) setLoading(false)
          return
        }
      }
      hasLoadedUser.current = false
      loadedUserIdRef.current = null
      writeUserCache(null)
      setUser(null)
      setServerError(false)
      setLoading(false)
    }
  }

  const retryAuth = async () => {
    if (fetchingProfile.current) return
    setServerError(false)
    setLoading(true)
    try {
      const { data: { session }, timedOut } = await getSessionWithTimeout()
      if (!session) {
        if (timedOut && readUserCache()) {
          setUser(readUserCache())
          hasLoadedUser.current = true
          setLoading(false)
          return
        }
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
        // If we have a cached user, use it instead of showing an error screen.
        const cached = readUserCache()
        if (cached) {
          setUser(cached)
          hasLoadedUser.current = true
        } else {
          setServerError(true)
        }
        setLoading(false)
      }
    }, BOOT_TIMEOUT_MS)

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
        writeUserCache(null)
        setUser(null)
        setRecoveryMode(false)
        setServerError(false)
        setLoading(false)
        return
      }
      if (!session) return
      const incomingUserId = session?.user?.id
      const userSwitched = hasLoadedUser.current && loadedUserIdRef.current && incomingUserId && loadedUserIdRef.current !== incomingUserId
      if (userSwitched) {
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        writeUserCache(null)
        setUser(null)
      }
      window.clearTimeout(bootTimer)
      await handleSession(session, { silent: hasLoadedUser.current })
    })

    const initializeAuth = async () => {
      try {
        const { data: { session }, timedOut } = await getSessionWithTimeout()
        window.clearTimeout(bootTimer)
        if (session) {
          const cached = readUserCache()
          if (cached) {
            // Show cached profile immediately — no waiting, no spinner.
            setUser(cached)
            hasLoadedUser.current = true
            loadedUserIdRef.current = session.user.id
            setLoading(false)
            // Refresh profile in the background without blocking the UI.
            loadSessionProfile(session, { silent: true })
          } else {
            await handleSession(session)
          }
        } else {
          await handleSession(null, { timedOut })
        }
      } catch (err) {
        window.clearTimeout(bootTimer)
        console.error('[Auth] initial session failed:', err?.message)
        const cached = readUserCache()
        if (cached) {
          setUser(cached)
          hasLoadedUser.current = true
        } else {
          setServerError(true)
        }
        setLoading(false)
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        supabase.auth.startAutoRefresh?.()
        if (hasLoadedUser.current && !fetchingProfile.current) {
          getSessionWithTimeout()
            .then(({ data: { session } }) => {
              if (session) {
                return handleSession(session, { silent: true })
              }
            })
            .catch(err => console.error('[Auth] visibility refresh failed:', err?.message))
        }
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

  const activateLocalFallbackSession = async (email) => {
    const cleanEmail = (email || 'demo@fitwork.local').trim().toLowerCase()
    const baseName = (cleanEmail.split('@')[0] || 'atleta').replace('.', '_')
    const localToken = `local-dev:${cleanEmail}`
    const fallbackProfile = {
      id: `local-${cleanEmail}`,
      email: cleanEmail,
      username: baseName,
      full_name: baseName.charAt(0).toUpperCase() + baseName.slice(1),
      onboarding_completed: true,
    }
    try {
      localStorage.setItem('fitwork_local_token', localToken)
      writeUserCache(fallbackProfile)
    } catch {}
    const syntheticSession = {
      access_token: localToken,
      user: { id: `local-${cleanEmail}`, email: cleanEmail }
    }
    try {
      const profile = await authService.getMe({
        headers: { Authorization: `Bearer ${localToken}` }
      })
      const finalProfile = profile || fallbackProfile
      writeUserCache(finalProfile)
      hasLoadedUser.current = true
      loadedUserIdRef.current = syntheticSession.user.id
      setServerError(false)
      setUser(finalProfile)
      setLoading(false)
    } catch {
      hasLoadedUser.current = true
      loadedUserIdRef.current = syntheticSession.user.id
      setServerError(false)
      setUser(fallbackProfile)
      setLoading(false)
    }
    return { session: syntheticSession, user: syntheticSession.user }
  }

  const login = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        if (String(error.message || '').toLowerCase().includes('fetch')) {
          await activateLocalFallbackSession(email)
          return
        }
        throw new Error(error.message)
      }
      if (data?.session) {
        await handleSession(data.session, { silent: false })
      }
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('fetch')) {
        await activateLocalFallbackSession(email)
        return
      }
      throw err
    }
  }

  const register = async ({ email, password, full_name }) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name } },
      })
      if (error) {
        if (String(error.message || '').toLowerCase().includes('fetch')) {
          return await activateLocalFallbackSession(email)
        }
        throw new Error(error.message)
      }
      return data
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('fetch')) {
        return await activateLocalFallbackSession(email)
      }
      throw err
    }
  }

  const verifySignupOtp = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    })
    if (error) {
      const { data: fallbackData, error: fallbackError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'email',
      })
      if (fallbackError) throw new Error(error.message || fallbackError.message)
      return fallbackData
    }
    return data
  }

  const resendOtp = async (email, type = 'signup') => {
    const { error } = await supabase.auth.resend({
      type,
      email,
    })
    if (error) throw new Error(error.message)
  }

  const logout = async () => {
    try {
      localStorage.removeItem('fitwork_local_token')
    } catch {}
    await supabase.auth.signOut().catch(() => {})
    writeUserCache(null)
    setUser(null)
  }

  const sendPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) throw new Error(error.message)
  }

  const verifyPasswordResetOtp = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'recovery',
    })
    if (error) throw new Error(error.message)
    return data
  }

  const resetPasswordWithOtp = async (email, token, newPassword) => {
    const { error: otpError } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'recovery',
    })
    if (otpError) throw new Error(otpError.message)
    const { data, error: pwdError } = await supabase.auth.updateUser({ password: newPassword })
    if (pwdError) throw new Error(pwdError.message)
    return data
  }

  const updatePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw new Error(error.message)
    setRecoveryMode(false)
    await supabase.auth.signOut()
    setUser(null)
  }

  const updateUser = async (data) => {
    try {
      const updated = await authService.updateMe(data)
      writeUserCache(updated)
      setUser(updated)
      return updated
    } catch (err) {
      if (err.queued) {
        const optimistic = { ...user, ...data }
        writeUserCache(optimistic)
        setUser(optimistic)
        return optimistic
      }
      throw err
    }
  }

  const deleteAccount = async () => {
    await authService.deleteAccount()
    writeUserCache(null)
    await supabase.auth.signOut()
    setUser(null)
  }

  const completeOnboarding = async (profileData) => {
    const updated = await authService.updateMe({ ...profileData, onboarding_completed: true })
    writeUserCache(updated)
    setUser(updated)
  }

  return (
    <AuthContext.Provider value={{
      user,
      login,
      register,
      verifySignupOtp,
      resendOtp,
      sendPasswordReset,
      verifyPasswordResetOtp,
      resetPasswordWithOtp,
      logout,
      updateUser,
      deleteAccount,
      completeOnboarding,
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
