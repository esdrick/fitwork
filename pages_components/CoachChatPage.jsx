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

// Config visual de cada tarjeta de acción que el coach puede devolver,
// para no repetir el mismo marcado seis veces con solo el color cambiando.
const ACTION_CONFIG = {
  routine_created: {
    icon: CheckCircle, label: 'Rutina creada', target: 'routines', cta: 'Ver',
    color: 'var(--green)', tint: 'rgba(48, 209, 88, 0.1)', border: 'rgba(48, 209, 88, 0.3)',
    subtitle: (a) => `${a.name} · ${a.day_of_week} · ${a.exercise_count} ejercicios`,
  },
  routine_updated: {
    icon: CheckCircle, label: 'Rutina actualizada', target: 'routines', cta: 'Ver',
    color: 'var(--white)', tint: 'var(--surface-subtle)', border: 'var(--card-border)',
    subtitle: (a) => a.summary ? `${a.name} · ${a.summary}` : `${a.name} · ${a.day} · ${a.exercise_count} ejercicios`,
  },
  workout_logged: {
    icon: Dumbbell, label: 'Entrenamiento registrado', target: 'workouts', cta: 'Ver',
    color: 'var(--green)', tint: 'rgba(48, 209, 88, 0.1)', border: 'rgba(48, 209, 88, 0.3)',
    subtitle: (a) => `${(a.exercise_names || []).slice(0, 3).join(', ')}${(a.exercise_names?.length || 0) > 3 ? ` +${a.exercise_names.length - 3}` : ''} · ${a.total_sets} series`,
  },
  workout_updated: {
    icon: Dumbbell, label: 'Entrenamiento actualizado', target: 'workouts', cta: 'Ver',
    color: 'var(--white)', tint: 'var(--surface-subtle)', border: 'var(--card-border)',
    subtitle: (a) => a.summary || 'Cambios guardados en tu sesión',
  },
  nutrition_plan_created: {
    icon: CheckCircle, label: 'Plan de alimentación creado', target: 'nutrition', cta: 'Ver en Nutrición',
    color: 'var(--green)', tint: 'rgba(48, 209, 88, 0.1)', border: 'rgba(48, 209, 88, 0.3)',
    subtitle: (a) => a.name,
  },
  extra_workout_logged: {
    icon: Flame, label: 'Actividad registrada', target: 'workouts', cta: 'Ver',
    color: '#f97316', tint: 'rgba(249, 115, 22, 0.1)', border: 'rgba(249, 115, 22, 0.3)',
    subtitle: (a) => `${a.title} · ${a.duration_minutes} min${a.distance_km ? ` · ${a.distance_km} km` : ''} · ${a.calories_burned} kcal`,
  },
  meal_logged: {
    icon: Utensils, label: 'Comida registrada', target: 'nutrition', cta: 'Ver en Nutrición',
    color: 'var(--green)', tint: 'rgba(48, 209, 88, 0.1)', border: 'rgba(48, 209, 88, 0.3)',
    subtitle: (a) => `${(a.food_names || []).join(', ')} · ${a.total_calories} kcal · ${a.total_protein}g prot`,
  },
  wellness_logged: {
    icon: Moon, label: 'Bienestar registrado', target: 'wellness', cta: 'Ver',
    color: '#60a5fa', tint: 'rgba(96, 165, 250, 0.1)', border: 'rgba(96, 165, 250, 0.3)',
    subtitle: (a) => {
      const bits = []
      if (a.sleep_hours) bits.push(`${a.sleep_hours}h sueño`)
      if (a.mood) bits.push(`ánimo: ${a.mood}`)
      if (a.pain_areas?.length > 0) bits.push(`molestia: ${a.pain_areas.join(', ')}`)
      return bits.length > 0 ? bits.join(' · ') : 'Check-in guardado'
    },
  },
}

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
          background: 'var(--surface-subtle)', padding: '1px 5px', borderRadius: '4px',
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
    <div className="coach-codeblock">
      <div className="coach-codeblock-head">
        <button
          onClick={handleCopy}
          title={copied ? 'Copiado' : 'Copiar código'}
          className={`coach-copy-btn${copied ? ' copied' : ''}`}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
        </button>
      </div>
      <pre className="coach-codeblock-pre">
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
          <span style={{ color: 'var(--gray-400)', flexShrink: 0, fontSize: '12px', fontWeight: 600 }}>{numberedMatch[1]}.</span>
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
          <span style={{ color: 'var(--gray-400)', flexShrink: 0, fontSize: '10px' }}>▸</span>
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
      className={`coach-copy-btn${copied ? ' copied' : ''}`}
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
      <div className="coach-row user">
        <div className="coach-bubble user">{msg.content}</div>
      </div>
    )
  }

  return (
    <div className="coach-row">
      <div className="coach-row-avatar">
        <Bot size={13} color="var(--white)" />
      </div>
      <div className="coach-col">
        <div className={`coach-bubble bot${isError ? ' error' : ''}`}>
          {isEmpty ? (
            <div className="coach-typing"><span /><span /><span /></div>
          ) : (
            <>
              {renderMarkdown(msg.content)}
              {isStreaming && <span className="coach-caret" />}
            </>
          )}
        </div>
        {!isEmpty && !isStreaming && !isError && !!msg.content && (
          <div className="coach-copy-row">
            <CopyButton text={msg.content} />
          </div>
        )}
      </div>
    </div>
  )
}

function ActionCard({ type, action, onNavigate }) {
  const config = ACTION_CONFIG[type]
  if (!config) return null
  const Icon = config.icon
  return (
    <div
      className="coach-action-card"
      style={{ '--accent': config.color, '--accent-tint': config.tint, '--accent-border': config.border }}
    >
      <div className="coach-action-left">
        <Icon size={15} color={config.color} style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div className="coach-action-title">{config.label}</div>
          <div className="coach-action-sub">{config.subtitle(action)}</div>
        </div>
      </div>
      <button className="coach-action-cta" onClick={onNavigate}>
        {config.cta} <ArrowRight size={11} />
      </button>
    </div>
  )
}

function HistoryDrawer({ open, onClose, conversations, activeConvId, onSelectConv, onDeleteConv, onNewChat }) {
  if (!open) return null

  const grouped = groupConversationsByDate(conversations)

  return (
    <div className="coach-drawer-backdrop" onClick={onClose}>
      <div className="coach-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="coach-drawer-header">
          <span className="coach-drawer-title">Chats</span>
          <button className="coach-icon-btn" onClick={onClose} title="Cerrar">
            <X size={18} />
          </button>
        </div>

        <button className="coach-drawer-newchat" onClick={() => { onNewChat(); onClose() }}>
          <Plus size={16} /> Nuevo chat
        </button>

        <div className="coach-drawer-list">
          {conversations.length === 0 ? (
            <div className="coach-drawer-empty">Aún no hay conversaciones guardadas</div>
          ) : (
            grouped.map(([label, items]) => (
              <div key={label} className="coach-drawer-section">
                <div className="coach-drawer-section-label">{label}</div>
                {items.map((conv) => {
                  const isActive = conv.id === activeConvId
                  return (
                    <div
                      key={conv.id}
                      className={`coach-drawer-item${isActive ? ' active' : ''}`}
                      onClick={() => { onSelectConv(conv.id); onClose() }}
                    >
                      <div className="coach-drawer-item-body">
                        <div className="coach-drawer-item-title">
                          {conv.title || 'Conversación sin título'}
                        </div>
                        <div className="coach-drawer-item-meta">
                          {formatDate(conv.updated_at || conv.created_at)}
                          {conv.message_count ? ` · ${conv.message_count} msj` : ''}
                        </div>
                      </div>
                      <button
                        className="coach-drawer-delete"
                        onClick={(e) => { e.stopPropagation(); onDeleteConv(conv.id) }}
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
      document.body.style.overflow = prevOverflow === 'hidden' ? '' : prevOverflow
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
      if (actions?.some((a) => a.type === 'extra_workout_logged' || a.type === 'workout_logged' || a.type === 'workout_updated')) {
        cacheRemove('workouts_w0')
        cacheRemove('all_workouts_history')
        cacheRemove('workouts')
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

  // Sin conversación real todavía: centramos el saludo + sugerencias en vez
  // de dejarlos pegados arriba con un vacío enorme debajo.
  const showEmptyState = messages.length === 1 && !loading && !insightLoading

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
        @keyframes coachMsgIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes coachFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes coachSlideIn {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }

        /* ── Shell ── */
        .coach-shell {
          position: fixed; inset: 0;
          display: flex; flex-direction: column;
          width: 100vw;
          background: var(--black);
          overflow: hidden;
          z-index: 9999;
          overscroll-behavior: none;
        }

        /* ── Header (iOS 26 Liquid Glass) ── */
        .coach-header {
          display: flex; align-items: center; gap: 10px;
          padding: calc(10px + env(safe-area-inset-top, 0px)) 16px 12px;
          background: var(--header-bg);
          -webkit-backdrop-filter: blur(28px) saturate(200%);
          backdrop-filter: blur(28px) saturate(200%);
          flex-shrink: 0;
          z-index: 10;
        }
        .coach-icon-btn {
          display: flex; align-items: center; justify-content: center;
          width: 40px; height: 40px; min-width: 40px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.08);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          backdrop-filter: blur(20px) saturate(180%);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 4px 12px rgba(0, 0, 0, 0.24);
          color: var(--white); cursor: pointer;
          transition: transform 130ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease;
          touch-action: manipulation; flex-shrink: 0;
        }
        [data-theme="light"] .coach-icon-btn {
          border-color: rgba(0, 0, 0, 0.06);
          background: rgba(255, 255, 255, 0.86);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 2px 10px rgba(0, 0, 0, 0.06);
          color: #1C1C1E;
        }
        .coach-icon-btn:active { transform: scale(0.91); }
        .coach-avatar {
          width: 38px; height: 38px; border-radius: 50%;
          background: var(--surface-subtle);
          border: 1px solid var(--card-border);
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .coach-header-info { min-width: 0; flex: 1; }
        .coach-header-title {
          font-family: var(--font); font-size: 16px; font-weight: 600;
          letter-spacing: -0.02em; color: var(--white);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .coach-header-status {
          font-size: 12px; font-weight: 500; color: var(--gray-400);
          display: flex; align-items: center; gap: 5px; margin-top: 1px;
        }
        .coach-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
        .coach-header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

        /* ── Messages ── */
        .coach-messages {
          flex: 1; overflow-y: auto;
          padding: 16px 16px 12px;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-y: contain;
        }
        .coach-messages::-webkit-scrollbar { display: none; }
        .coach-messages-inner { display: flex; flex-direction: column; min-height: 100%; }
        .coach-messages-inner.centered { justify-content: center; }
        .coach-date-divider {
          text-align: center; font-size: 12px; font-weight: 500;
          color: var(--gray-400); margin: 2px 0 18px;
        }
        .coach-row {
          display: flex; gap: 8px; align-items: flex-end;
          margin-bottom: 12px;
          animation: coachMsgIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .coach-row.user { justify-content: flex-end; }
        .coach-row-avatar {
          width: 28px; height: 28px; border-radius: 50%;
          background: var(--surface-subtle);
          border: 1px solid var(--card-border);
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0; margin-bottom: 2px;
        }
        .coach-col { display: flex; flex-direction: column; min-width: 0; max-width: 82%; }
        .coach-bubble {
          padding: 12px 16px; font-size: 15px; line-height: 1.5;
          word-break: break-word; white-space: pre-wrap;
        }
        .coach-bubble.bot {
          background: #1C1C1E; color: var(--white);
          border: none;
          border-radius: 22px 22px 22px 6px;
        }
        [data-theme="light"] .coach-bubble.bot {
          background: #FFFFFF;
          box-shadow: 0 2px 10px -2px rgba(0, 0, 0, 0.05);
        }
        .coach-bubble.bot.error {
          background: rgba(255, 69, 58, 0.12);
          border: none;
          color: var(--red);
        }
        .coach-bubble.user {
          background: var(--white); color: var(--black);
          border-radius: 22px 22px 6px 22px;
          max-width: 82%;
          font-weight: 500;
        }
        .coach-caret {
          display: inline-block; width: 2px; height: 14px;
          background: var(--white); margin-left: 2px; vertical-align: middle;
          animation: coachBlink 0.9s steps(1) infinite;
        }
        .coach-copy-row { margin-top: 4px; }
        .coach-copy-btn {
          display: flex; align-items: center; justify-content: center;
          width: 28px; height: 28px; padding: 0;
          border-radius: 50%; border: none; background: transparent;
          color: var(--gray-400); cursor: pointer; touch-action: manipulation;
          transition: background 150ms ease, color 150ms ease;
        }
        .coach-copy-btn:hover { background: var(--surface-subtle); color: var(--white); }
        .coach-copy-btn.copied { color: var(--green); }

        .coach-typing { display: flex; gap: 5px; align-items: center; padding: 3px 0; }
        .coach-typing span {
          width: 6px; height: 6px; border-radius: 50%;
          background: var(--gray-400); display: inline-block;
          animation: coachPulse 1.2s ease-in-out infinite;
        }
        .coach-typing span:nth-child(2) { animation-delay: 0.2s; }
        .coach-typing span:nth-child(3) { animation-delay: 0.4s; }

        /* ── Suggestion chips (iOS 26 borderless pills) ── */
        .coach-suggestions {
          display: flex; flex-direction: column; align-items: flex-end;
          gap: 9px; margin: 4px 0 20px;
        }
        .coach-chip {
          display: inline-flex; align-items: center; gap: 8px;
          max-width: 92%; padding: 11px 16px;
          border-radius: 999px; border: none;
          background: #1C1C1E; color: var(--white);
          font-family: var(--font); font-size: 14px; font-weight: 500; line-height: 1.3;
          text-align: left; cursor: pointer; touch-action: manipulation;
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease;
        }
        [data-theme="light"] .coach-chip {
          background: #FFFFFF;
          box-shadow: 0 2px 10px -2px rgba(0, 0, 0, 0.06);
        }
        .coach-chip svg { flex-shrink: 0; color: var(--gray-400); }
        .coach-chip:active { transform: scale(0.96); }

        /* ── Action cards (iOS 26 borderless) ── */
        .coach-action-card {
          display: flex; align-items: center; justify-content: space-between;
          gap: 10px; margin: 2px 0 12px 36px;
          padding: 14px 16px; border-radius: 20px;
          border: none; background: #1C1C1E;
          animation: coachMsgIn 0.22s ease-out;
        }
        [data-theme="light"] .coach-action-card {
          background: #FFFFFF;
          box-shadow: 0 2px 12px -2px rgba(0, 0, 0, 0.05);
        }
        .coach-action-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .coach-action-title { font-size: 13.5px; font-weight: 600; color: var(--white); }
        .coach-action-sub {
          font-size: 12px; color: var(--gray-400); margin-top: 2px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .coach-action-cta {
          display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
          background: var(--surface-subtle); border: none; border-radius: 999px;
          color: var(--white);
          font-size: 12px; font-weight: 600; cursor: pointer;
          padding: 6px 12px; touch-action: manipulation;
          transition: transform 130ms ease, opacity 150ms ease;
        }
        .coach-action-cta:active { transform: scale(0.94); }

        /* ── Code blocks ── */
        .coach-codeblock {
          margin: 8px 0; border-radius: 14px; overflow: hidden;
          border: none; background: rgba(0, 0, 0, 0.28);
        }
        [data-theme="light"] .coach-codeblock {
          background: #F2F2F7;
        }
        .coach-codeblock-head {
          display: flex; align-items: center; justify-content: flex-end;
          padding: 5px 8px; background: rgba(118, 118, 128, 0.12);
        }
        .coach-codeblock-pre {
          margin: 0; padding: 10px 12px; overflow-x: auto;
          font-size: 12.5px; line-height: 1.5;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: var(--white);
        }

        /* ── Scroll-to-bottom pill ── */
        .coach-scrolldown {
          position: absolute; bottom: 92px; right: 18px; z-index: 20;
          display: flex; align-items: center; gap: 5px;
          padding: 9px 15px; border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: rgba(28, 28, 32, 0.80);
          -webkit-backdrop-filter: blur(24px) saturate(180%);
          backdrop-filter: blur(24px) saturate(180%);
          color: var(--white); font-size: 12.5px; font-weight: 600; cursor: pointer;
          box-shadow: 0 8px 22px rgba(0, 0, 0, 0.26);
          touch-action: manipulation;
          transition: transform 150ms ease;
        }
        [data-theme="light"] .coach-scrolldown {
          border-color: rgba(0, 0, 0, 0.06);
          background: rgba(255, 255, 255, 0.88);
          color: #1C1C1E;
        }
        .coach-scrolldown:active { transform: scale(0.95); }

        /* ── Composer (iOS 26 Floating Liquid Glass Bar) ── */
        .coach-composer {
          padding: 10px 14px calc(14px + env(safe-area-inset-bottom, 0px));
          flex-shrink: 0;
          background: var(--header-bg);
          -webkit-backdrop-filter: blur(28px) saturate(200%);
          backdrop-filter: blur(28px) saturate(200%);
          display: flex; align-items: flex-end; gap: 8px;
        }
        .coach-composer-pill {
          flex: 1; min-width: 0; display: flex; align-items: center;
          background: #1C1C1E;
          border: 1px solid rgba(255, 255, 255, 0.10);
          border-radius: 26px; padding: 4px 6px 4px 18px;
          transition: border-color 180ms ease, box-shadow 180ms ease;
        }
        [data-theme="light"] .coach-composer-pill {
          background: #FFFFFF;
          border-color: rgba(0, 0, 0, 0.06);
          box-shadow: 0 2px 12px -2px rgba(0, 0, 0, 0.06);
        }
        .coach-composer-pill.focused {
          border-color: var(--card-border-hover);
          box-shadow: 0 0 0 3px var(--surface-subtle);
        }
        .coach-textarea {
          flex: 1; background: transparent; border: none;
          padding: 10px 0; color: var(--white); font-size: 16px;
          resize: none; font-family: var(--font); line-height: 1.4;
          max-height: 120px; outline: none; touch-action: manipulation;
        }
        .coach-textarea::placeholder { color: var(--gray-400); }
        .coach-send-btn {
          width: 44px; height: 44px; min-width: 44px;
          border-radius: 50%; border: none;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0; cursor: pointer; touch-action: manipulation;
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease;
          margin-bottom: 2px;
        }
        .coach-send-btn.ready { background: var(--white); color: var(--black); }
        .coach-send-btn.idle { background: #1C1C1E; color: var(--gray-500); cursor: not-allowed; }
        [data-theme="light"] .coach-send-btn.idle { background: #E5E5EA; color: #8E8E93; }
        .coach-send-btn:active { transform: scale(0.92); }

        /* ── History drawer (iOS 26 Grouped Surface) ── */
        .coach-drawer-backdrop {
          position: fixed; inset: 0;
          background: rgba(0, 0, 0, 0.48);
          backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
          z-index: 10000; display: flex; justify-content: flex-end;
          animation: coachFadeIn 0.18s ease-out;
        }
        .coach-drawer {
          width: min(340px, 88vw); height: 100%;
          background: #1C1C1E; border: none;
          border-top-left-radius: 32px; border-bottom-left-radius: 32px;
          display: flex; flex-direction: column;
          box-shadow: -16px 0 40px rgba(0, 0, 0, 0.45);
          animation: coachSlideIn 0.24s cubic-bezier(0.22, 1, 0.36, 1);
        }
        [data-theme="light"] .coach-drawer {
          background: #F2F2F7;
          box-shadow: -12px 0 32px rgba(0, 0, 0, 0.14);
        }
        .coach-drawer-header {
          padding: calc(16px + env(safe-area-inset-top, 0px)) 18px 12px;
          display: flex; align-items: center; justify-content: space-between;
        }
        .coach-drawer-title { font-size: 22px; font-weight: 700; color: var(--white); letter-spacing: -0.025em; }
        .coach-drawer-newchat {
          margin: 4px 16px 8px; width: calc(100% - 32px);
          display: flex; align-items: center; justify-content: center; gap: 8px;
          height: 44px; padding: 0 16px; border-radius: 999px;
          border: none; background: var(--white); color: var(--black);
          font-family: var(--font); font-size: 14px; font-weight: 600; cursor: pointer;
          touch-action: manipulation;
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .coach-drawer-newchat:active { transform: scale(0.96); }
        .coach-drawer-list { flex: 1; overflow-y: auto; padding: 6px 14px 24px; }
        .coach-drawer-section { margin-bottom: 10px; }
        .coach-drawer-section-label {
          font-size: 12px; font-weight: 600; color: var(--gray-400);
          letter-spacing: -0.01em;
          padding: 10px 6px 6px;
        }
        .coach-drawer-item {
          display: flex; align-items: center; justify-content: space-between; gap: 8px;
          padding: 12px 14px; border-radius: 16px; margin-bottom: 6px;
          background: #2C2C2E; border: none; cursor: pointer;
          touch-action: manipulation;
          transition: transform 140ms ease, background-color 160ms ease;
        }
        [data-theme="light"] .coach-drawer-item { background: #FFFFFF; }
        .coach-drawer-item:active { transform: scale(0.98); }
        .coach-drawer-item.active { background: var(--surface-hover); }
        .coach-drawer-item-body { min-width: 0; flex: 1; }
        .coach-drawer-item-title {
          font-size: 14px; font-weight: 600; color: var(--white);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .coach-drawer-item.active .coach-drawer-item-title { color: var(--white); }
        .coach-drawer-item-meta { font-size: 12px; color: var(--gray-400); margin-top: 2px; }
        .coach-drawer-delete {
          display: flex; align-items: center; justify-content: center;
          width: 30px; height: 30px; flex-shrink: 0;
          border-radius: 50%; border: none; background: transparent;
          color: var(--gray-400); cursor: pointer; touch-action: manipulation;
          transition: background 150ms ease, color 150ms ease;
        }
        .coach-drawer-delete:hover { background: rgba(255, 69, 58, 0.14); color: var(--red); }
        .coach-drawer-empty { color: var(--gray-400); font-size: 13.5px; text-align: center; margin-top: 40px; padding: 0 24px; }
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
      <div className="coach-shell" style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}>

        {/* ── Header ── */}
        <div className="coach-header">
          <button
            className="coach-icon-btn"
            onClick={() => navigateTo(previousPage || 'dashboard')}
            title="Volver"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="coach-avatar">
            <Bot size={18} color="var(--white)" />
          </div>

          <div className="coach-header-info">
            <div className="coach-header-title">FitCoach</div>
            <div className="coach-header-status">
              <span className="coach-status-dot" />
              IA activa
            </div>
          </div>

          <div className="coach-header-actions">
            <button className="coach-icon-btn" onClick={startNewChat} title="Nuevo chat">
              <Plus size={19} />
            </button>
            <button className="coach-icon-btn" onClick={() => setShowHistoryDrawer(true)} title="Historial de chats">
              <History size={18} />
            </button>
          </div>
        </div>

        {/* ── Mensajes ── */}
        <div
          ref={scrollContainerRef}
          onScroll={handleMessagesScroll}
          className="coach-messages"
        >
          <div className={`coach-messages-inner${showEmptyState ? ' centered' : ''}`}>
            {!showEmptyState && <div className="coach-date-divider">Hoy</div>}

            {messages.map((msg, i) => (
              <div key={i}>
                {(msg.content || (!msg.content && !msg.actions?.length)) && (
                  <MessageBubble msg={msg} />
                )}
                {msg.actions?.map((action, j) => (
                  <ActionCard
                    key={j}
                    type={action.type}
                    action={action}
                    onNavigate={() => navigateTo(ACTION_CONFIG[action.type]?.target || 'dashboard')}
                  />
                ))}
              </div>
            ))}

            {showEmptyState && (
              <div className="coach-suggestions">
                {QUICK_ACTIONS.map(({ label, icon: Icon, type }) => (
                  <button
                    key={label}
                    className="coach-chip"
                    onClick={() => type === 'insight' ? fetchInsight() : sendChip(label)}
                  >
                    <Icon size={14} />
                    {label}
                  </button>
                ))}
              </div>
            )}

            {insightLoading && (
              <div className="coach-row">
                <div className="coach-row-avatar">
                  <Bot size={13} color="var(--white)" />
                </div>
                <div className="coach-bubble bot">
                  <div className="coach-typing"><span /><span /><span /></div>
                </div>
              </div>
            )}
          </div>
          <div ref={bottomRef} />
        </div>

        {!isNearBottom && (
          <button
            className="coach-scrolldown"
            onClick={() => scrollToBottom()}
            title="Ir al último mensaje"
          >
            <ArrowDown size={14} /> Nuevo mensaje
          </button>
        )}

        {/* ── Input Bar Flotante ── */}
        <div className="coach-composer">
          <div className={`coach-composer-pill${composerFocused ? ' focused' : ''}`}>
            <textarea
              ref={inputRef}
              className="coach-textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Escribe tu pregunta..."
              disabled={loading || insightLoading}
              rows={1}
              inputMode="text"
              enterKeyHint="send"
              onFocus={() => { setComposerFocused(true); handleInputFocus() }}
              onBlur={() => setComposerFocused(false)}
              onInput={(e) => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
            />
          </div>
          <button
            className={`coach-send-btn ${input.trim() && !loading ? 'ready' : 'idle'}`}
            onClick={send}
            disabled={loading || insightLoading || !input.trim()}
          >
            {loading
              ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
              : <Send size={18} />
            }
          </button>
        </div>
      </div>
    </>
  )
}
