'use client'

import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase/client'
import { authService } from '@/services/auth'
import { getSiteUrl } from '@/lib/supabase/siteUrl'

const AuthContext = createContext(null)
const SESSION_TIMEOUT_MS = 5000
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

  const getSessionWithTimeout = () =>
    withTimeout(
      supabase.auth.getSession(),
      SESSION_TIMEOUT_MS,
      'Supabase session timed out'
    ).catch(err => {
      console.warn('[AuthContext] getSession warning:', err.message)
      return { data: { session: null } }
    })

  const loadSessionProfile = async (session, { silent = false } = {}) => {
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
    } catch {
      if (mounted.current) setLoading(false)
    }
  }

  useEffect(() => {
    mounted.current = true

    const bootTimer = setTimeout(() => {
      if (mounted.current && loading && !hasLoadedUser.current) {
        console.warn('[Auth] Boot timeout reached, clearing loading state')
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

    const handleSession = async (session, { silent = false } = {}) => {
      if (!session) {
        window.clearTimeout(bootTimer)
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        writeUserCache(null)
        setUser(null)
        setServerError(false)
        if (!silent && mounted.current) setLoading(false)
        return
      }
      if (hasLoadedUser.current && loadedUserIdRef.current === session.user.id && user) {
        window.clearTimeout(bootTimer)
        if (!silent && mounted.current) setLoading(false)
        return
      }
      window.clearTimeout(bootTimer)
      await loadSessionProfile(session, { silent })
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
        writeUserCache(null)
        setUser(null)
        setRecoveryMode(false)
        setServerError(false)
        setLoading(false)
        return
      }
      const incomingUserId = session?.user?.id
      const userSwitched = hasLoadedUser.current && loadedUserIdRef.current && incomingUserId && loadedUserIdRef.current !== incomingUserId
      if (userSwitched) {
        hasLoadedUser.current = false
        loadedUserIdRef.current = null
        writeUserCache(null)
        setUser(null)
      }
      await handleSession(session, { silent: hasLoadedUser.current })
    })

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await getSessionWithTimeout()
        if (session) {
          const cached = readUserCache()
          if (cached) {
            setUser(cached)
            hasLoadedUser.current = true
            loadedUserIdRef.current = session.user.id
            setLoading(false)
            window.clearTimeout(bootTimer)
            loadSessionProfile(session, { silent: true })
          } else {
            await handleSession(session)
          }
        } else {
          await handleSession(session)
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
    const siteUrl = getSiteUrl()
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name },
        emailRedirectTo: `${siteUrl}/auth/callback`,
      },
    })
    if (error) throw new Error(error.message)
    return data
  }

  const verifySignupOtp = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    })
    if (error) {
      const { data: dataEmail, error: errorEmail } = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'email',
      })
      if (errorEmail) throw new Error(error.message || errorEmail.message)
      return dataEmail
    }
    return data
  }

  const resendOtp = async (email) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    })
    if (error) throw new Error(error.message)
  }

  const logout = async () => {
    await supabase.auth.signOut()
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
