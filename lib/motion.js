/**
 * FitWork — Apple Liquid Glass Spring Motion System
 * Numeric spring presets derived from DESIGN_MOTION_SPEC.md
 */

export const SPRING_PRESS = {
  type: 'spring',
  stiffness: 380,
  damping: 24,
  mass: 0.8,
}

export const SPRING_LIQUID = {
  type: 'spring',
  stiffness: 260,
  damping: 20,
  mass: 0.9,
}

export const SPRING_SHEET = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.95,
}

export const SPRING_PAGE = {
  type: 'spring',
  stiffness: 290,
  damping: 29,
  mass: 0.9,
}

export const SPRING_STAGGER_ITEM = {
  type: 'spring',
  stiffness: 280,
  damping: 24,
  mass: 0.85,
}

export const SPRING_GENTLE = {
  type: 'spring',
  stiffness: 180,
  damping: 18,
  mass: 1,
}

/* Apple WWDC "Designing Fluid Interfaces" spring presets (damping ratio + response) */
export const SPRING_APPLE_UI = {
  type: 'spring',
  bounce: 0,
  duration: 0.38,
}

export const SPRING_APPLE_MOMENTUM = {
  type: 'spring',
  bounce: 0.2,
  duration: 0.4,
}

export const SPRING_APPLE_DRAWER = {
  type: 'spring',
  bounce: 0.18,
  duration: 0.34,
}

export const EASE_IOS = [0.22, 1, 0.36, 1]

export const PAGE_VARIANTS = {
  initial: {
    opacity: 0,
  },
  animate: {
    opacity: 1,
    transition: { duration: 0.2, ease: EASE_IOS },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.12, ease: EASE_IOS },
  },
}

/**
 * Solid, directional screen transition (no black-screen gap).
 * Incoming screen enters immediately at high opacity along the navigation axis
 * while the outgoing screen gently recedes underneath.
 */
export const SOLID_PAGE_VARIANTS = {
  initial: (direction = 0) => ({
    opacity: 0.94,
    x: direction > 0 ? 22 : direction < 0 ? -22 : 0,
    zIndex: 2,
  }),
  animate: {
    opacity: 1,
    x: 0,
    zIndex: 2,
    transition: {
      x: { type: 'spring', bounce: 0, duration: 0.34 },
      opacity: { duration: 0.14, ease: EASE_IOS },
    },
  },
  exit: (direction = 0) => ({
    opacity: 0,
    x: direction > 0 ? -14 : direction < 0 ? 14 : 0,
    zIndex: 1,
    pointerEvents: 'none',
    transition: {
      x: { duration: 0.16, ease: EASE_IOS },
      opacity: { duration: 0.14, ease: EASE_IOS },
    },
  }),
}

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
}

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_STAGGER_ITEM,
  },
}

export const MODAL_BACKDROP_VARIANTS = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2, ease: EASE_IOS } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: EASE_IOS } },
}

export const MODAL_CARD_VARIANTS = {
  initial: { opacity: 0, scale: 0.94, y: 16 },
  animate: { opacity: 1, scale: 1, y: 0, transition: SPRING_SHEET },
  exit: { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.15, ease: EASE_IOS } },
}

export const SHEET_VARIANTS = {
  initial: { y: '100%' },
  animate: { y: 0, transition: SPRING_SHEET },
  exit: { y: '100%', transition: { duration: 0.2, ease: EASE_IOS } },
}

export const COLLAPSE_VARIANTS = {
  initial: { opacity: 0, height: 0, scale: 0.985 },
  animate: {
    opacity: 1,
    height: 'auto',
    scale: 1,
    transition: {
      height: SPRING_SHEET,
      opacity: { duration: 0.2, ease: EASE_IOS },
      scale: SPRING_LIQUID,
    },
  },
  exit: {
    opacity: 0,
    height: 0,
    scale: 0.985,
    transition: {
      height: { duration: 0.2, ease: EASE_IOS },
      opacity: { duration: 0.14, ease: EASE_IOS },
    },
  },
}
