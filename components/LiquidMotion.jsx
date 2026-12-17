'use client'

import { motion, AnimatePresence } from 'framer-motion'
import {
  SPRING_PRESS,
  SPRING_LIQUID,
  SPRING_STAGGER_ITEM,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  COLLAPSE_VARIANTS,
  PAGE_VARIANTS,
} from '@/lib/motion'

/**
 * Page-level wrapper with Apple-style spring entrance.
 */
export function LiquidPage({ children, className = '', style, ...props }) {
  return (
    <motion.div
      variants={PAGE_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      style={style}
      {...props}
    >
      {children}
    </motion.div>
  )
}

/**
 * Staggered bento / list container.
 */
export function LiquidStagger({ children, className = '', style, ...props }) {
  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className={className}
      style={style}
      {...props}
    >
      {children}
    </motion.div>
  )
}

/**
 * Individual staggered item inside LiquidStagger.
 */
export function LiquidStaggerItem({ children, className = '', style, layout = false, ...props }) {
  return (
    <motion.div
      variants={STAGGER_ITEM}
      layout={layout}
      className={className}
      style={style}
      {...props}
    >
      {children}
    </motion.div>
  )
}

/**
 * Tactile spring tap surface (cards, tiles, rows, buttons).
 */
export function LiquidTap({
  as = 'div',
  scale = 0.97,
  children,
  className = '',
  style,
  disabled = false,
  ...props
}) {
  const Component = motion[as] || motion.div
  return (
    <Component
      whileTap={disabled ? undefined : { scale }}
      transition={SPRING_PRESS}
      className={className}
      style={style}
      disabled={disabled}
      {...props}
    >
      {children}
    </Component>
  )
}

/**
 * Liquid glass sliding pill for tabs and segmented controls.
 * Render inside a `position: relative` button when active.
 */
export function LiquidActivePill({ layoutId, className = 'liquid-active-pill', style }) {
  return (
    <motion.span
      layoutId={layoutId}
      className={className}
      style={style}
      transition={SPRING_LIQUID}
      aria-hidden="true"
    />
  )
}

/**
 * Smooth height + opacity accordion/disclosure with spring damping.
 */
export function LiquidCollapse({ isOpen, children, className = '', style }) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="liquid-collapse"
          variants={COLLAPSE_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          style={{ overflow: 'hidden', ...style }}
          className={className}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Spring-animated progress bar fill (width 0% -> pct%).
 */
export function LiquidProgressBar({ pct = 0, className = '', style }) {
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0))
  return (
    <motion.div
      className={className}
      initial={false}
      animate={{ width: `${clamped}%` }}
      transition={SPRING_STAGGER_ITEM}
      style={style}
    />
  )
}
