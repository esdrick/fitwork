'use client'

import { useEffect, useRef, useState } from 'react'

const HIDE_THRESHOLD = 10
const SHOW_THRESHOLD = 10
const TOP_OFFSET = 40

// Replica el comportamiento de la barra superior de X: se repliega al
// bajar y reaparece al subir o al llegar arriba del todo.
export function useHeaderCollapse() {
  const [collapsed, setCollapsed] = useState(false)
  const lastY = useRef(0)
  const accum = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    lastY.current = window.scrollY

    const onScroll = () => {
      const y = window.scrollY
      const delta = y - lastY.current
      lastY.current = y

      if (y <= TOP_OFFSET) {
        accum.current = 0
        setCollapsed(false)
        return
      }

      const sameDirection = (delta >= 0 && accum.current >= 0) || (delta <= 0 && accum.current <= 0)
      accum.current = sameDirection ? accum.current + delta : delta

      if (accum.current > HIDE_THRESHOLD) {
        setCollapsed(true)
      } else if (accum.current < -SHOW_THRESHOLD) {
        setCollapsed(false)
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return collapsed
}
