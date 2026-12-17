'use client'

import { motion } from 'framer-motion'
import { Play, Dumbbell, Flag, Timer, Sparkles } from 'lucide-react'
import { SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'

/**
 * Apple Fitness (iOS 26 Dark) Workout Launcher Card:
 * Deep olive surface, vibrant neon-lime workout icon top-left,
 * circular neon-lime Play CTA top-right, bold workout title,
 * and 3 quick-action pill controls underneath.
 */
export default function FitnessWorkoutCard({
  title = 'Entrenamiento',
  subtitle = '',
  icon: Icon = Dumbbell,
  actionIcon: ActionIcon = Play,
  onStart,
  actions = [], // [{ icon: Component, label, onClick, active }]
  showPlayButton = true,
  disabled = false,
  className = '',
}) {
  const { vibrateTap } = useHaptic()

  const defaultActions = actions.length > 0
    ? actions
    : [
        { icon: Flag, label: 'Objetivo', onClick: onStart },
        { icon: Sparkles, label: 'FitCoach', onClick: onStart },
        { icon: Timer, label: 'Temporizador', onClick: onStart },
      ]

  const handleStart = (e) => {
    e?.stopPropagation?.()
    if (disabled) return
    vibrateTap?.()
    onStart?.()
  }

  return (
    <motion.div
      className={`fitness-workout-card ${disabled ? 'is-disabled' : ''} ${className}`}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      transition={SPRING_PRESS}
      onClick={handleStart}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          handleStart(e)
        }
      }}
    >
      <div className="fitness-workout-card-top">
        <div className="fitness-workout-icon" aria-hidden="true">
          <Icon size={34} strokeWidth={2.2} />
        </div>

        {showPlayButton && (
          <motion.button
            type="button"
            className="fitness-play-btn"
            onClick={handleStart}
            disabled={disabled}
            aria-label={`Iniciar ${title}`}
            whileTap={disabled ? undefined : { scale: 0.90 }}
            transition={SPRING_PRESS}
          >
            <ActionIcon
              size={ActionIcon === Play ? 20 : 22}
              fill={ActionIcon === Play ? 'currentColor' : 'none'}
              strokeWidth={ActionIcon === Play ? 2 : 2.6}
              style={ActionIcon === Play ? { marginLeft: 2 } : undefined}
            />
          </motion.button>
        )}
      </div>

      <div className="fitness-workout-copy">
        <h3 className="fitness-workout-title">{title}</h3>
        {subtitle && <p className="fitness-workout-subtitle">{subtitle}</p>}
      </div>

      <div className="fitness-workout-pills" onClick={(e) => e.stopPropagation()}>
        {defaultActions.slice(0, 3).map((act, idx) => {
          const ActIcon = act.icon
          return (
            <motion.button
              key={idx}
              type="button"
              className={`fitness-workout-pill-btn${act.active ? ' is-active' : ''}`}
              onClick={() => {
                vibrateTap?.()
                act.onClick?.()
              }}
              aria-label={act.label}
              title={act.label}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_PRESS}
            >
              {ActIcon && <ActIcon size={17} strokeWidth={2} />}
            </motion.button>
          )
        })}
      </div>
    </motion.div>
  )
}
