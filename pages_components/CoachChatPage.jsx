'use client'

import { useState, useRef, useEffect } from 'react'
import { coachService } from '@/services/coach'
import { cacheRemove } from '@/services/dataCache'
import {
  ArrowLeft, Send, Loader2, Bot,
  Sparkles, Dumbbell, Zap, TrendingUp,
  CheckCircle, ArrowRight, Plus, History, Trash2, X, Flame, Utensils, Moon,
  Copy, Check, ArrowDown,
} from 'lucide-react'

const WELCOME_MESSAGE = {
  role: 'assistant',
  content: '¡Hola! Soy FitCoach 💪\n\n¿Qué deseas hacer hoy?',
}

const QUICK_ACTIONS = [
  { label: 'Analizar mi semana',           icon: Sparkles,   type: 'insight' },
  { label: 'Planifica una rutina para mí', icon: Dumbbell,   type: 'chat'    },
  { label: '¿Hay señales de fatiga?',      icon: Zap,        type: 'chat'    },
  { label: '¿Cómo va mi progresión?',      icon: TrendingUp, type: 'chat'    },
]

function formatDate(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'Ahora mismo'
  if (diffMins < 60) return `Hace ${diffMins} min`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `Hace ${diffHours} h`
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function groupConversationsByDate(conversations) {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const buckets = { Hoy: [], Ayer: [], 'Últimos 7 días': [], Anteriores: [] }
  conversations.forEach((conv) => {
    const d = new Date(conv.updated_at || conv.created_at || Date.now())
    const startOfThat = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const diffDays = Math.round((startOfToday - startOfThat) / 86400000)
    if (diffDays <= 0) buckets['Hoy'].push(conv)
    else if (diffDays === 1) buckets['Ayer'].push(conv)
    else if (diffDays <= 7) buckets['Últimos 7 días'].push(conv)
    else buckets['Anteriores'].push(conv)
  })
  return Object.entries(buckets).filter(([, items]) => items.length > 0)
}

function inlineMarkdown(text) {
  const parts = []
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+?)`)/g
  let last = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    if (match[0].startsWith('**')) {
      parts.push(<strong key={match.index} style={{ fontWeight: 600 }}>{match[2]}</strong>)
    } else if (match[0].startsWith('`')) {
      parts.push(
        <code key={match.index} style={{
          background: 'rgba(255,255,255,0.08)', padding: '1px 5px', borderRadius: '4px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.9em',
        }}>{match[4]}</code>
      )
    } else {
      parts.push(<em key={match.index}>{match[3]}</em>)
    }
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : parts
}

function CodeBlock({ code }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div style={{
      margin: '8px 0', borderRadius: '10px', overflow: 'hidden',
      border: '1px solid var(--gray-800)', background: '#0d0d0d',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
        padding: '5px 6px', background: 'var(--gray-900)',
        borderBottom: '1px solid var(--gray-800)',
      }}>
        <button
          onClick={handleCopy}
          title={copied ? 'Copiado' : 'Copiar código'}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: copied ? 'var(--green)' : 'var(--gray-500)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: '24px', height: '24px', borderRadius: '6px',
            padding: 0, touchAction: 'manipulation',
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
        </button>
      </div>
      <pre style={{
        margin: 0, padding: '10px 12px', overflowX: 'auto',
        fontSize: '12.5px', lineHeight: '1.5',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        color: 'var(--gray-200)',
      }}>
        <code>{code}</code>
      </pre>
    </div>
  )
}

function renderMarkdown(text) {
  const rawLines = text.split('\n')
  const elements = []
  let key = 0
  let i = 0
  while (i < rawLines.length) {
    const line = rawLines[i]

    const fenceMatch = line.match(/^\s*```(\w*)\s*$/)
    if (fenceMatch) {
      const codeLines = []
      i++
      while (i < rawLines.length && !/^\s*```/.test(rawLines[i])) {
        codeLines.push(rawLines[i])
        i++
      }
      i++ // saltar la línea de cierre ```
      elements.push(<CodeBlock key={key++} code={codeLines.join('\n')} />)
      continue
    }

    if (line.trim() === '') { elements.push(<br key={key++} />); i++; continue }

    const headerMatch = line.match(/^(#{1,3})\s+(.+)/)
    if (headerMatch) {
      const sizeBySharp = { 1: '16px', 2: '15px', 3: '14px' }
      elements.push(
        <div key={key++} style={{
          fontWeight: 700, fontSize: sizeBySharp[headerMatch[1].length],
          margin: '6px 0 4px', color: 'var(--white)',
        }}>
          {inlineMarkdown(headerMatch[2])}
        </div>
      )
      i++
      continue
    }

    const numberedMatch = line.match(/^\s*(\d+)[.)]\s+(.+)/)
    if (numberedMatch) {
      elements.push(
        <div key={key++} style={{ display: 'flex', gap: '6px', alignItems: 'baseline', marginBottom: '2px' }}>
          <span style={{ color: 'var(--gold)', flexShrink: 0, fontSize: '12px', fontWeight: 600 }}>{numberedMatch[1]}.</span>
          <span>{inlineMarkdown(numberedMatch[2])}</span>
        </div>
      )
      i++
      continue
    }

    const listMatch = line.match(/^[\s]*[-•]\s+(.+)/)
    if (listMatch) {
      elements.push(
        <div key={key++} style={{ display: 'flex', gap: '6px', alignItems: 'baseline', marginBottom: '2px' }}>
          <span style={{ color: 'var(--gold)', flexShrink: 0, fontSize: '10px' }}>▸</span>
          <span>{inlineMarkdown(listMatch[1])}</span>
        </div>
      )
      i++
      continue
    }

    elements.push(<div key={key++}>{inlineMarkdown(line)}</div>)
    i++
  }
  return elements
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async (e) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button
      onClick={handleCopy}
      title={copied ? 'Copiado' : 'Copiar mensaje'}
      style={{
        background: 'none', border: 'none', cursor: 'pointer',
        color: copied ? 'var(--green)' : 'var(--gray-500)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '26px', height: '26px', borderRadius: '7px',
        padding: 0, touchAction: 'manipulation',
        transition: 'background 0.15s, color 0.15s',
      }}
      onMouseEnter={(e) => { if (!copied) { e.currentTarget.style.background = 'var(--gray-800)'; e.currentTarget.style.color = 'var(--gray-300)' } }}
      onMouseLeave={(e) => { if (!copied) { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--gray-500)' } }}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  )
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user'
  const isError = !!msg.isError
  const isStreaming = !!msg.streaming
  const isEmpty = isStreaming && !msg.content

  if (isUser) {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '14px' }}>
        <div style={{
          maxWidth: '82%',
          padding: '10px 16px',
          borderRadius: '20px',
          background: 'var(--gold)',
          color: 'var(--black)',
          fontSize: '15px',
          lineHeight: '1.5',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
        }}>
          {msg.content}
        </div>
      </div>
    )
  }

  return (
    <div style={{ marginBottom: '14px' }}>
      <div style={{
        fontSize: '15px',
        lineHeight: '1.65',
        wordBreak: 'break-word',
        color: isError ? 'var(--red)' : 'var(--white)',
        padding: isError ? '10px 14px' : '0',
        background: isError ? 'rgba(192,57,43,0.1)' : 'transparent',
        border: isError ? '1px solid rgba(192,57,43,0.3)' : 'none',
        borderRadius: isError ? '14px' : 0,
      }}>
        {isEmpty ? (
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', padding: '6px 0' }}>
            {[0, 1, 2].map((i) => (
              <span key={i} style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: 'var(--gray-400)', display: 'inline-block',
                animation: `coachPulse 1.2s ease-in-out ${i * 0.2}s infinite`,
              }} />
            ))}
          </div>
        ) : (
          <>
            {renderMarkdown(msg.content)}
            {isStreaming && (
              <span style={{
                display: 'inline-block', width: '2px', height: '14px',
                background: 'var(--gold)', marginLeft: '2px', verticalAlign: 'middle',
                animation: 'coachBlink 0.9s steps(1) infinite',
              }} />
            )}
          </>
        )}
      </div>
      {!isEmpty && !isStreaming && !isError && !!msg.content && (
        <div style={{ marginTop: '2px' }}>
          <CopyButton text={msg.content} />
        </div>
      )}
    </div>
  )
}

function RoutineCreatedCard({ action, onNavigate }) {
  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid var(--green)', background: 'rgba(39,174,96,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <CheckCircle size={14} color="var(--green)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--green)' }}>Rutina creada</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-400)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {action.name} · {action.day_of_week} · {action.exercise_count} ejercicios
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: 'var(--green)',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function RoutineUpdatedCard({ action, onNavigate }) {
  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid var(--gold)', background: 'rgba(212,175,55,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <CheckCircle size={14} color="var(--gold)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--gold)' }}>Rutina actualizada</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-400)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {action.name} · {action.day} · {action.exercise_count} ejercicios
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: 'var(--gold)',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function NutritionPlanCreatedCard({ action, onNavigate }) {
  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid var(--gold)', background: 'rgba(var(--gold-rgb), 0.1)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <CheckCircle size={14} color="var(--gold)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--gold)' }}>Plan de Alimentación Creado</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-400)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {action.name}
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: 'var(--gold)',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver en Nutrición <ArrowRight size={11} />
      </button>
    </div>
  )
}

function ExtraWorkoutLoggedCard({ action, onNavigate }) {
  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid #f97316', background: 'rgba(249,115,22,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <Flame size={16} color="#f97316" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#f97316' }}>Actividad registrada</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-300)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {action.title} · {action.duration_minutes} min{action.distance_km ? ` · ${action.distance_km} km` : ''} · 🔥 {action.calories_burned} kcal
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: '#f97316',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function MealLoggedCard({ action, onNavigate }) {
  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid var(--green)', background: 'rgba(34,197,94,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <Utensils size={16} color="var(--green)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--green)' }}>Comida registrada</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-300)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {(action.food_names || []).join(', ')} · {action.total_calories} kcal · {action.total_protein}g prot
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: 'var(--green)',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver en Nutrición <ArrowRight size={11} />
      </button>
    </div>
  )
}

function WellnessLoggedCard({ action, onNavigate }) {
  const bits = []
  if (action.sleep_hours) bits.push(`${action.sleep_hours}h sueño`)
  if (action.mood) bits.push(`ánimo: ${action.mood}`)
  if (action.pain_areas?.length > 0) bits.push(`molestia: ${action.pain_areas.join(', ')}`)

  return (
    <div style={{
      marginLeft: '0', marginBottom: '10px',
      padding: '12px 16px', borderRadius: '12px',
      border: '1px solid #60a5fa', background: 'rgba(96,165,250,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <Moon size={16} color="#60a5fa" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#60a5fa' }}>Bienestar registrado</div>
          <div style={{ fontSize: '11px', color: 'var(--gray-300)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {bits.length > 0 ? bits.join(' · ') : 'Check-in guardado'}
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex', alignItems: 'center', gap: '4px',
          background: 'none', border: 'none', color: '#60a5fa',
          fontSize: '11px', fontWeight: 600, cursor: 'pointer',
          flexShrink: 0, padding: '4px 0', touchAction: 'manipulation',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', gap: '5px', alignItems: 'center', padding: '6px 0', marginBottom: '14px' }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{
          width: '6px', height: '6px', borderRadius: '50%',
          background: 'var(--gray-400)', display: 'inline-block',
          animation: `coachPulse 1.2s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
    </div>
  )
}

function HistoryDrawer({ open, onClose, conversations, activeConvId, onSelectConv, onDeleteConv, onNewChat }) {
  if (!open) return null

  const grouped = groupConversationsByDate(conversations)

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(4px)',
      WebkitBackdropFilter: 'blur(4px)',
      zIndex: 10000,
      display: 'flex',
      justifyContent: 'flex-end',
    }}>
      <div style={{
        width: 'min(330px, 88vw)',
        height: '100%',
        background: 'var(--gray-900)',
        borderLeft: '1px solid var(--gray-800)',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '-8px 0 24px rgba(0,0,0,0.5)',
      }}>
        <div style={{
          padding: 'calc(16px + env(safe-area-inset-top, 0px)) 16px 14px',
          borderBottom: '1px solid var(--gray-800)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontWeight: 600, color: 'var(--white)', fontSize: '15px' }}>Chats</span>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', color: 'var(--gray-400)',
              cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--gray-800)' }}>
          <button
            onClick={() => { onNewChat(); onClose() }}
            style={{
              width: '100%', padding: '11px 10px', borderRadius: '10px',
              border: 'none', background: 'transparent',
              color: 'var(--gold)', fontSize: '13.5px', fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: '10px',
              cursor: 'pointer', touchAction: 'manipulation',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--gray-800)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <Plus size={17} /> Nuevo chat
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px' }}>
          {conversations.length === 0 ? (
            <div style={{ color: 'var(--gray-500)', fontSize: '13px', textAlign: 'center', marginTop: '30px' }}>
              No hay conversaciones guardadas
            </div>
          ) : (
            grouped.map(([label, items]) => (
              <div key={label} style={{ marginBottom: '14px' }}>
                <div style={{
                  fontSize: '11px', fontWeight: 600, color: 'var(--gray-500)',
                  textTransform: 'uppercase', letterSpacing: '0.04em',
                  padding: '6px 10px',
                }}>
                  {label}
                </div>
                {items.map((conv) => {
                  const isActive = conv.id === activeConvId
                  return (
                    <div
                      key={conv.id}
                      onClick={() => { onSelectConv(conv.id); onClose() }}
                      style={{
                        padding: '10px 10px',
                        borderRadius: '10px',
                        marginBottom: '2px',
                        background: isActive ? 'var(--gray-800)' : 'transparent',
                        cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                      onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
                    >
                      <div style={{
                        fontSize: '13.5px', fontWeight: isActive ? 600 : 500,
                        color: isActive ? 'var(--gold)' : 'var(--white)',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        minWidth: 0, flex: 1,
                      }}>
                        {conv.title || 'Conversación sin título'}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); onDeleteConv(conv.id) }}
                        style={{
                          background: 'none', border: 'none', color: 'var(--gray-600)',
                          cursor: 'pointer', padding: '6px', borderRadius: '6px',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--red)')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--gray-600)')}
                        title="Eliminar chat"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default function CoachChatPage({ navigateTo, previousPage = 'dashboard', initialPrompt = '', onClearInitialPrompt }) {
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [insightLoading, setInsightLoading] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(null)
  const [composerFocused, setComposerFocused] = useState(false)

  const [conversations, setConversations] = useState([])
  const [activeConvId, setActiveConvId] = useState(null)
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false)

  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const sentInitialPromptRef = useRef(false)
  const scrollContainerRef = useRef(null)
  const isNearBottomRef = useRef(true)
  const [isNearBottom, setIsNearBottom] = useState(true)

  const scrollToBottom = (behavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior })
    isNearBottomRef.current = true
    setIsNearBottom(true)
  }

  const handleMessagesScroll = () => {
    const el = scrollContainerRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const near = distance < 120
    isNearBottomRef.current = near
    setIsNearBottom(near)
  }

  useEffect(() => {
    if (isNearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loading, insightLoading])

  useEffect(() => {
    if (!initialPrompt) {
      inputRef.current?.focus()
    }
  }, [initialPrompt])

  // Cargar historial de conversaciones y conversación activa inicial (Híbrido API + LocalStorage)
  useEffect(() => {
    const hasIncomingPrompt = Boolean(initialPrompt && initialPrompt.trim())
    const loadConversations = async () => {
      // 1. Cargar desde LocalStorage para respuesta inmediata
      let localConvs = []
      try {
        const rawLocal = localStorage.getItem('fitcoach_saved_conversations')
        if (rawLocal) {
          localConvs = JSON.parse(rawLocal)
          if (Array.isArray(localConvs) && localConvs.length > 0) {
            setConversations(localConvs)
          }
        }
      } catch {}

      const savedId = hasIncomingPrompt ? null : localStorage.getItem('fitcoach_active_conv_id')
      if (savedId) {
        try {
          const rawActiveMsgs = localStorage.getItem(`fitcoach_conv_${savedId}`)
          if (rawActiveMsgs) {
            const parsedMsgs = JSON.parse(rawActiveMsgs)
            if (Array.isArray(parsedMsgs) && parsedMsgs.length > 0) {
              setMessages(parsedMsgs)
              setActiveConvId(savedId)
            }
          }
        } catch {}
      }

      // 2. Sincronizar con el backend
      try {
        const list = await coachService.getConversations()
        if (Array.isArray(list) && list.length > 0) {
          setConversations(list)
          localStorage.setItem('fitcoach_saved_conversations', JSON.stringify(list))

          if (savedId) {
            const found = list.find((c) => String(c.id) === String(savedId))
            if (found) {
              const detail = await coachService.getConversation(savedId)
              if (detail && detail.messages && detail.messages.length > 0) {
                setMessages(detail.messages)
                setActiveConvId(savedId)
                localStorage.setItem(`fitcoach_conv_${savedId}`, JSON.stringify(detail.messages))
              }
            }
          }
        }
      } catch (e) {
        console.warn('Sincronización de conversaciones con servidor offline, usando local cache:', e)
      }
    }
    loadConversations()
  }, [])

  // Auto-enviar consulta contextual (p. ej. desde Resumen Semanal)
  useEffect(() => {
    const promptText = (initialPrompt || '').trim()
    if (!promptText || sentInitialPromptRef.current) return
    sentInitialPromptRef.current = true
    onClearInitialPrompt?.()

    localStorage.removeItem('fitcoach_active_conv_id')
    setActiveConvId(null)
    const userMsg = { role: 'user', content: promptText }
    const newMessages = [WELCOME_MESSAGE, userMsg]
    setMessages(newMessages)
    runCoachTurn({ text: promptText, baseMessages: newMessages, history: [], convIdForRequest: null, titleForNewConv: 'Resumen semanal' })
  }, [initialPrompt])

  // Soporte para visualViewport en iOS / Móvil
  useEffect(() => {
    if (typeof window === 'undefined') return

    const updateViewport = () => {
      const vv = window.visualViewport
      const h = vv ? vv.height : window.innerHeight
      setViewportHeight(h)
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0)
      }
    }

    updateViewport()

    const vv = window.visualViewport
    if (vv) {
      vv.addEventListener('resize', updateViewport)
      vv.addEventListener('scroll', updateViewport)
    } else {
      window.addEventListener('resize', updateViewport)
    }

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      if (vv) {
        vv.removeEventListener('resize', updateViewport)
        vv.removeEventListener('scroll', updateViewport)
      } else {
        window.removeEventListener('resize', updateViewport)
      }
      document.body.style.overflow = prevOverflow
    }
  }, [])

  const handleInputFocus = () => {
    setTimeout(() => {
      window.scrollTo(0, 0)
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 150)
  }

  const addErrorBubble = (text) =>
    setMessages((prev) => [...prev, { role: 'assistant', content: text, isError: true }])

  const selectConversation = async (convId) => {
    try {
      // Intentar cargar de la API
      const detail = await coachService.getConversation(convId)
      if (detail && detail.messages && detail.messages.length > 0) {
        setMessages(detail.messages)
        setActiveConvId(convId)
        localStorage.setItem('fitcoach_active_conv_id', convId)
        localStorage.setItem(`fitcoach_conv_${convId}`, JSON.stringify(detail.messages))
        return
      }
    } catch {}

    // Fallback a LocalStorage si API falló
    try {
      const raw = localStorage.getItem(`fitcoach_conv_${convId}`)
      if (raw) {
        const msgs = JSON.parse(raw)
        setMessages(msgs.length > 0 ? msgs : [WELCOME_MESSAGE])
        setActiveConvId(convId)
        localStorage.setItem('fitcoach_active_conv_id', convId)
        return
      }
    } catch {}

    setMessages([WELCOME_MESSAGE])
    setActiveConvId(convId)
    localStorage.setItem('fitcoach_active_conv_id', convId)
  }

  const startNewChat = () => {
    setActiveConvId(null)
    setMessages([WELCOME_MESSAGE])
    localStorage.removeItem('fitcoach_active_conv_id')
  }

  const deleteConversation = async (convId) => {
    try {
      await coachService.deleteConversation(convId)
    } catch (e) {
      console.warn('Error eliminando conversación en servidor:', e)
    }

    setConversations((prev) => {
      const nextList = prev.filter((c) => String(c.id) !== String(convId))
      try {
        localStorage.setItem('fitcoach_saved_conversations', JSON.stringify(nextList))
        localStorage.removeItem(`fitcoach_conv_${convId}`)
      } catch {}
      return nextList
    })

    if (String(activeConvId) === String(convId)) {
      startNewChat()
    }
  }

  const fetchInsight = async () => {
    if (insightLoading || loading) return
    setInsightLoading(true)
    try {
      const reply = await coachService.getInsight()
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
    } catch {
      addErrorBubble('❌ No se pudo obtener el análisis. Verifica tu conexión e intenta de nuevo.')
    } finally {
      setInsightLoading(false)
    }
  }

  const updateConversationStateAndCache = (convId, updatedMessages, textTitle) => {
    if (!convId) return
    setActiveConvId(convId)
    try {
      localStorage.setItem('fitcoach_active_conv_id', String(convId))
      localStorage.setItem(`fitcoach_conv_${convId}`, JSON.stringify(updatedMessages))

      setConversations((prev) => {
        const exists = prev.some((c) => String(c.id) === String(convId))
        let next
        if (exists) {
          next = prev.map((c) =>
            String(c.id) === String(convId)
              ? { ...c, updated_at: new Date().toISOString(), message_count: updatedMessages.length }
              : c
          )
        } else {
          next = [
            {
              id: convId,
              title: textTitle ? textTitle.slice(0, 35) : 'Nueva conversación',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              message_count: updatedMessages.length,
            },
            ...prev,
          ]
        }
        localStorage.setItem('fitcoach_saved_conversations', JSON.stringify(next))
        return next
      })
    } catch {}
  }

  // Envía un turno al coach en streaming: agrega un mensaje "en vivo" que va
  // creciendo con cada fragmento de texto hasta que el backend confirma el final.
  const runCoachTurn = async ({ text, baseMessages, history, convIdForRequest, titleForNewConv }) => {
    setLoading(true)
    scrollToBottom('auto')
    const placeholderIndex = baseMessages.length
    setMessages([...baseMessages, { role: 'assistant', content: '', streaming: true }])
    let streamedText = ''
    try {
      const { response, actions, conversation_id } = await coachService.chatStream(text, history, convIdForRequest, {
        onDelta: (chunk) => {
          streamedText += chunk
          setMessages((prev) => {
            if (prev.length <= placeholderIndex) return prev
            const next = [...prev]
            next[placeholderIndex] = { role: 'assistant', content: streamedText, streaming: true }
            return next
          })
        },
      })
      const finalMessages = [...baseMessages, { role: 'assistant', content: response, actions }]
      setMessages(finalMessages)
      if (actions?.some((a) => a.type === 'extra_workout_logged')) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('fitwork-workout-updated', { detail: actions }))
        }
      }
      if (actions?.some((a) => a.type === 'routine_created' || a.type === 'routine_updated')) {
        cacheRemove('routines_raw')
        cacheRemove('exercises')
      }
      const effectiveId = conversation_id || convIdForRequest || Date.now()
      updateConversationStateAndCache(effectiveId, finalMessages, titleForNewConv)
      coachService.getConversations().then(setConversations).catch(() => {})
    } catch {
      setMessages([...baseMessages, { role: 'assistant', content: '❌ Error de conexión con el servidor. Intenta de nuevo.', isError: true }])
    } finally {
      setLoading(false)
    }
  }

  const sendChip = (text) => {
    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    const history = newMessages.slice(1, -1).map((m) => ({ role: m.role, content: m.content }))
    runCoachTurn({ text, baseMessages: newMessages, history, convIdForRequest: activeConvId, titleForNewConv: text })
  }

  const send = async () => {
    const text = input.trim()
    if (!text || loading) return
    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    const history = newMessages.slice(1, -1).map((m) => ({ role: m.role, content: m.content }))
    await runCoachTurn({ text, baseMessages: newMessages, history, convIdForRequest: activeConvId, titleForNewConv: text })
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <>
      <style>{`
        @keyframes coachPulse {
          0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
          40%            { opacity: 1;   transform: scale(1);   }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes coachBlink {
          0%, 50%  { opacity: 1; }
          50.01%, 100% { opacity: 0; }
        }
      `}</style>

      {/* Drawer de Historial */}
      <HistoryDrawer
        open={showHistoryDrawer}
        onClose={() => setShowHistoryDrawer(false)}
        conversations={conversations}
        activeConvId={activeConvId}
        onSelectConv={selectConversation}
        onDeleteConv={deleteConversation}
        onNewChat={startNewChat}
      />

      {/* Contenedor Fijo con Altura Dinámica para Teclado iOS */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        height: viewportHeight ? `${viewportHeight}px` : '100dvh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--black)',
        overflow: 'hidden',
        zIndex: 9999,
        overscrollBehavior: 'none',
      }}>

        {/* ── Header Flotante ── */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: 'calc(12px + env(safe-area-inset-top, 0px)) 16px 12px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: 'var(--header-bg)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          flexShrink: 0,
          zIndex: 10,
        }}>
          <button
            onClick={() => navigateTo(previousPage || 'dashboard')}
            style={{
              background: 'var(--gray-800)',
              border: 'none', color: 'var(--white)',
              cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              padding: '10px', borderRadius: '12px',
              touchAction: 'manipulation', flexShrink: 0,
            }}
          >
            <ArrowLeft size={20} />
          </button>

          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'var(--gold)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <Bot size={18} color="#0a0a0a" />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontFamily: 'var(--font-display)',
              fontSize: '15px',
              fontWeight: 700,
              letterSpacing: '-0.3px',
              color: 'var(--white)',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              FitCoach
            </div>
            <div style={{ fontSize: '11px', color: 'var(--green)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: 'var(--green)', display: 'inline-block',
              }} />
              IA activa
            </div>
          </div>

          {/* Botones de Nuevo Chat e Historial */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              onClick={startNewChat}
              title="Nuevo Chat"
              style={{
                background: 'var(--gray-800)',
                border: '1px solid var(--gray-700)',
                color: 'var(--gold)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 10px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 600,
                touchAction: 'manipulation',
              }}
            >
              <Plus size={16} />
              <span className="hide-mobile">Nuevo</span>
            </button>
            <button
              onClick={() => setShowHistoryDrawer(true)}
              title="Historial de Chats"
              style={{
                background: 'var(--gray-800)',
                border: '1px solid var(--gray-700)',
                color: 'var(--white)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 10px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 600,
                touchAction: 'manipulation',
              }}
            >
              <History size={16} color="var(--gold)" />
              <span className="hide-mobile">Historial</span>
            </button>
          </div>
        </div>

        {/* ── Mensajes ── */}
        <div
          ref={scrollContainerRef}
          onScroll={handleMessagesScroll}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '18px 16px 8px',
            scrollbarWidth: 'thin',
            scrollbarColor: 'var(--gray-700) transparent',
            WebkitOverflowScrolling: 'touch',
            overscrollBehaviorY: 'contain',
          }}
        >
          {messages.map((msg, i) => (
            <div key={i}>
              {(msg.content || (!msg.content && !msg.actions?.length)) && (
                <MessageBubble msg={msg} />
              )}
              {msg.actions?.map((action, j) =>
                action.type === 'routine_created' ? (
                  <RoutineCreatedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('routines')}
                  />
                ) : action.type === 'routine_updated' ? (
                  <RoutineUpdatedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('routines')}
                  />
                ) : action.type === 'nutrition_plan_created' ? (
                  <NutritionPlanCreatedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('nutrition')}
                  />
                ) : action.type === 'extra_workout_logged' ? (
                  <ExtraWorkoutLoggedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('workouts')}
                  />
                ) : action.type === 'meal_logged' ? (
                  <MealLoggedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('nutrition')}
                  />
                ) : action.type === 'wellness_logged' ? (
                  <WellnessLoggedCard
                    key={j}
                    action={action}
                    onNavigate={() => navigateTo('wellness')}
                  />
                ) : null
              )}
            </div>
          ))}

          {messages.length === 1 && !loading && !insightLoading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              {QUICK_ACTIONS.map(({ label, icon: Icon, type }) => (
                <button
                  key={label}
                  onClick={() => type === 'insight' ? fetchInsight() : sendChip(label)}
                  style={{
                    width: '100%', padding: '14px 16px',
                    borderRadius: '14px',
                    border: '1px solid var(--gray-800)',
                    background: 'var(--gray-900)',
                    color: 'var(--white)',
                    fontSize: '14px', fontWeight: 500,
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '10px',
                    textAlign: 'left',
                    touchAction: 'manipulation',
                    transition: 'background 0.15s, border-color 0.15s',
                  }}
                  onTouchStart={(e) => (e.currentTarget.style.background = 'var(--gray-800)')}
                  onTouchEnd={(e) => (e.currentTarget.style.background = 'var(--gray-900)')}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--gray-800)'; e.currentTarget.style.borderColor = 'var(--gray-700)' }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--gray-900)'; e.currentTarget.style.borderColor = 'var(--gray-800)' }}
                >
                  <Icon size={16} color="var(--gold)" style={{ flexShrink: 0 }} />
                  {label}
                </button>
              ))}
            </div>
          )}

          {insightLoading && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {!isNearBottom && (
          <button
            onClick={() => scrollToBottom()}
            title="Ir al último mensaje"
            style={{
              position: 'absolute',
              bottom: '92px',
              right: '18px',
              zIndex: 20,
              display: 'flex', alignItems: 'center', gap: '5px',
              padding: '8px 14px',
              borderRadius: '20px',
              border: '1px solid var(--gray-700)',
              background: 'var(--gray-900)',
              color: 'var(--gold)',
              fontSize: '12px', fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
              touchAction: 'manipulation',
            }}
          >
            <ArrowDown size={14} /> Nuevo mensaje
          </button>
        )}

        {/* ── Input Bar Flotante ── */}
        <div style={{
          padding: '10px 12px calc(10px + env(safe-area-inset-bottom, 0px))',
          flexShrink: 0, background: 'var(--header-bg)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          boxShadow: '0 -4px 20px rgba(0,0,0,0.1)',
        }}>
          <div style={{
            display: 'flex', alignItems: 'flex-end', gap: '6px',
            background: 'var(--gray-800)',
            border: composerFocused ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
            boxShadow: composerFocused ? '0 0 12px rgba(var(--gold-rgb), 0.18)' : 'none',
            borderRadius: '24px',
            padding: '6px 6px 6px 18px',
            transition: 'border-color 0.2s, box-shadow 0.2s',
          }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Escribe tu pregunta..."
              disabled={loading || insightLoading}
              rows={1}
              inputMode="text"
              enterKeyHint="send"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                padding: '10px 0',
                color: 'var(--white)',
                fontSize: '16px',
                resize: 'none',
                fontFamily: 'var(--font-body)',
                lineHeight: '1.4',
                maxHeight: '120px',
                outline: 'none',
                touchAction: 'manipulation',
                WebkitAppearance: 'none',
              }}
              onFocus={() => { setComposerFocused(true); handleInputFocus() }}
              onBlur={() => setComposerFocused(false)}
              onInput={(e) => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
            />
            <button
              onClick={send}
              disabled={loading || insightLoading || !input.trim()}
              style={{
                width: '42px', height: '42px',
                borderRadius: '50%', border: 'none',
                background: input.trim() && !loading ? 'var(--gold)' : 'var(--gray-700)',
                color: input.trim() && !loading ? 'var(--black)' : 'var(--gray-500)',
                cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s', touchAction: 'manipulation',
                marginBottom: '2px',
              }}
            >
              {loading
                ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                : <Send size={18} />
              }
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
