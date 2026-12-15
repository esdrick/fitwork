import { useState, useRef, useEffect } from 'react'
import { coachService } from '@/services/coach'
import { cacheRemove } from '@/services/dataCache'
import { MessageCircle, X, Send, Loader2, Bot, User, Sparkles, CheckCircle, ArrowRight, Dumbbell, Zap, TrendingUp, Plus, Flame } from 'lucide-react'

const WELCOME_MESSAGE = {
  role: 'assistant',
  content: '¡Hola! Soy FitCoach 💪\n\n¿Qué deseas hacer hoy?',
}

const QUICK_ACTIONS = [
  { label: 'Analizar mi semana',             icon: Sparkles,   type: 'insight' },
  { label: 'Planifica una rutina para mí',   icon: Dumbbell,   type: 'chat'    },
  { label: '¿Hay señales de fatiga?',        icon: Zap,        type: 'chat'    },
  { label: '¿Cómo va mi progresión?',        icon: TrendingUp, type: 'chat'    },
]

function inlineMarkdown(text) {
  const parts = []
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*)/g
  let last = 0
  let match

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))

    if (match[0].startsWith('**')) {
      parts.push(<strong key={match.index} style={{ fontWeight: 600 }}>{match[2]}</strong>)
    } else {
      parts.push(<em key={match.index}>{match[3]}</em>)
    }
    last = match.index + match[0].length
  }

  if (last < text.length) parts.push(text.slice(last))
  return parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : parts
}

function renderMarkdown(text) {
  const lines = text.split('\n')
  const elements = []
  let key = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (line.trim() === '') {
      elements.push(<br key={key++} />)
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
      continue
    }

    elements.push(<div key={key++}>{inlineMarkdown(line)}</div>)
  }

  return elements
}

function RoutineCreatedCard({ action, onNavigate }) {
  return (
    <div
      style={{
        marginLeft: '36px',
        marginBottom: '8px',
        padding: '10px 14px',
        borderRadius: '12px',
        border: '1px solid var(--green)',
        background: 'rgba(39,174,96,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <CheckCircle size={14} color="var(--green)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--green)' }}>
            Rutina creada
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--gray-400)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {action.name} · {action.day_of_week} · {action.exercise_count} ejercicios
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          background: 'none',
          border: 'none',
          color: 'var(--green)',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          flexShrink: 0,
          padding: '4px 0',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function RoutineUpdatedCard({ action, onNavigate }) {
  return (
    <div
      style={{
        marginLeft: '36px',
        marginBottom: '8px',
        padding: '10px 14px',
        borderRadius: '12px',
        border: '1px solid var(--gold)',
        background: 'rgba(212,175,55,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <CheckCircle size={14} color="var(--gold)" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--gold)' }}>
            Rutina actualizada
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--gray-400)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {action.summary ? `${action.name} · ${action.summary}` : `${action.name} · ${action.day} · ${action.exercise_count} ejercicios`}
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          background: 'none',
          border: 'none',
          color: 'var(--gold)',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          flexShrink: 0,
          padding: '4px 0',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function WorkoutLoggedCard({ action, onNavigate }) {
  const isUpdate = action.type === 'workout_updated'
  const accent = isUpdate ? 'var(--gold)' : 'var(--green)'
  const bg = isUpdate ? 'rgba(212,175,55,0.08)' : 'rgba(39,174,96,0.08)'
  const subtitle = isUpdate
    ? (action.summary || 'Cambios guardados en tu sesión')
    : `${(action.exercise_names || []).slice(0, 3).join(', ')}${(action.exercise_names?.length || 0) > 3 ? ` +${action.exercise_names.length - 3}` : ''} · ${action.total_sets} series`
  return (
    <div
      style={{
        marginLeft: '36px',
        marginBottom: '8px',
        padding: '10px 14px',
        borderRadius: '12px',
        border: `1px solid ${accent}`,
        background: bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <Dumbbell size={15} color={accent} style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: accent }}>
            {isUpdate ? 'Entrenamiento actualizado' : 'Entrenamiento registrado'}
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--gray-300)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {subtitle}
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          background: 'none',
          border: 'none',
          color: accent,
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          flexShrink: 0,
          padding: '4px 0',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function ExtraWorkoutLoggedCard({ action, onNavigate }) {
  return (
    <div
      style={{
        marginLeft: '36px',
        marginBottom: '8px',
        padding: '10px 14px',
        borderRadius: '12px',
        border: '1px solid #f97316',
        background: 'rgba(249, 115, 22, 0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <Flame size={16} color="#f97316" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#f97316' }}>
            Actividad registrada
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--gray-300)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {action.title} · {action.duration_minutes} min{action.distance_km ? ` · ${action.distance_km} km` : ''} · 🔥 {action.calories_burned} kcal
          </div>
        </div>
      </div>
      <button
        onClick={onNavigate}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          background: 'none',
          border: 'none',
          color: '#f97316',
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          flexShrink: 0,
          padding: '4px 0',
        }}
      >
        Ver <ArrowRight size={11} />
      </button>
    </div>
  )
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user'
  const isError = !!msg.isError
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        gap: '8px',
        alignItems: 'flex-start',
        marginBottom: '12px',
      }}
    >
      {!isUser && (
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: isError ? 'rgba(192,57,43,0.3)' : 'var(--gold)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '2px',
          }}
        >
          <Bot size={14} color={isError ? 'var(--red)' : 'var(--black)'} />
        </div>
      )}
      <div
        style={{
          maxWidth: '82%',
          padding: '10px 14px',
          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          background: isUser ? 'var(--gold)' : isError ? 'rgba(192,57,43,0.12)' : 'var(--gray-800)',
          border: isError ? '1px solid rgba(192,57,43,0.3)' : 'none',
          color: isUser ? 'var(--black)' : 'var(--white)',
          fontSize: '13px',
          lineHeight: '1.55',
          wordBreak: 'break-word',
        }}
      >
        {isUser ? msg.content : renderMarkdown(msg.content)}
      </div>
      {isUser && (
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: 'var(--gray-700)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '2px',
          }}
        >
          <User size={14} color="var(--gray-300)" />
        </div>
      )}
    </div>
  )
}

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' }}>
      <div
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: 'var(--gold)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Bot size={14} color="var(--black)" />
      </div>
      <div
        style={{
          padding: '12px 16px',
          borderRadius: '16px 16px 16px 4px',
          background: 'var(--gray-800)',
          display: 'flex',
          gap: '4px',
          alignItems: 'center',
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: 'var(--gray-400)',
              display: 'inline-block',
              animation: `coachPulse 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  )
}

export default function CoachChat({ navigateTo }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [insightLoading, setInsightLoading] = useState(false)
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 480)
  const [activeConvId, setActiveConvId] = useState(null)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      inputRef.current?.focus()
    }
  }, [open, messages])

  useEffect(() => {
    if (!open) return
    const loadSession = async () => {
      const savedId = localStorage.getItem('fitcoach_active_conv_id')
      if (savedId) {
        try {
          const idNum = parseInt(savedId, 10)
          const detail = await coachService.getConversation(idNum)
          if (detail && detail.messages && detail.messages.length > 0) {
            setMessages(detail.messages)
            setActiveConvId(idNum)
          }
        } catch (e) {
          console.error(e)
        }
      }
    }
    loadSession()
  }, [open])

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 480)
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const addErrorBubble = (text) =>
    setMessages((prev) => [...prev, { role: 'assistant', content: text, isError: true }])

  const startNewChat = () => {
    setActiveConvId(null)
    setMessages([WELCOME_MESSAGE])
    localStorage.removeItem('fitcoach_active_conv_id')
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

  const sendChip = (text) => {
    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setLoading(true)
    const history = newMessages.slice(1, -1).map((m) => ({ role: m.role, content: m.content }))
    coachService
      .chat(text, history, activeConvId)
      .then(({ response, actions, conversation_id }) => {
        setMessages((prev) => [...prev, { role: 'assistant', content: response, actions }])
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
        if (conversation_id) {
          setActiveConvId(conversation_id)
          localStorage.setItem('fitcoach_active_conv_id', conversation_id)
        }
      })
      .catch(() => addErrorBubble('❌ Error de conexión con el servidor. Intenta de nuevo.'))
      .finally(() => setLoading(false))
  }

  const send = async () => {
    const text = input.trim()
    if (!text || loading) return

    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    setLoading(true)

    try {
      const history = newMessages.slice(1, -1).map((m) => ({ role: m.role, content: m.content }))
      const { response, actions, conversation_id } = await coachService.chat(text, history, activeConvId)
      setMessages((prev) => [...prev, { role: 'assistant', content: response, actions }])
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
      if (conversation_id) {
        setActiveConvId(conversation_id)
        localStorage.setItem('fitcoach_active_conv_id', conversation_id)
      }
    } catch {
      addErrorBubble('❌ Error de conexión con el servidor. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  const panelStyle = isMobile
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '100dvh',
        width: '100vw',
        borderRadius: 0,
        animation: 'coachSlideUp 0.22s ease-out',
        background: 'var(--gray-900)',
        border: 'none',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1000,
        overflow: 'hidden',
      }
    : {
        position: 'fixed',
        bottom: '88px',
        right: '16px',
        width: 'min(400px, calc(100vw - 32px))',
        height: 'min(600px, calc(100svh - 120px))',
        borderRadius: '20px',
        animation: 'coachSlideUp 0.22s ease-out',
        background: 'var(--gray-900)',
        border: '1px solid var(--gray-700)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1000,
        boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        overflow: 'hidden',
      }

  return (
    <>
      <style>{`
        @keyframes coachPulse {
          0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
        @keyframes coachSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes spin {
          to { transform: rotate(0deg); }
        }
      `}</style>

      {open && (
        <div style={panelStyle}>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: isMobile
                ? 'calc(16px + env(safe-area-inset-top)) 20px 16px'
                : '16px 20px',
              borderBottom: '1px solid var(--gray-800)',
              background: 'var(--gray-900)',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'var(--gold)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bot size={18} color="var(--black)" />
              </div>
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '16px',
                    letterSpacing: '1.5px',
                    color: 'var(--white)',
                  }}
                >
                  FITCOACH
                </div>
                <div style={{ fontSize: '11px', color: 'var(--green)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} />
                  IA activa
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                  justifyContent: 'center',
                  padding: '8px',
                  borderRadius: '10px',
                }}
              >
                <Plus size={16} />
              </button>
              <button
                onClick={() => setOpen(false)}
                style={{
                  background: 'var(--gray-800)',
                  border: 'none',
                  color: 'var(--gray-300)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px',
                  borderRadius: '10px',
                }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Mensajes */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--gray-700) transparent',
              WebkitOverflowScrolling: 'touch',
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
                      onNavigate={() => {
                        setOpen(false)
                        navigateTo?.('routines')
                      }}
                    />
                  ) : action.type === 'routine_updated' ? (
                    <RoutineUpdatedCard
                      key={j}
                      action={action}
                      onNavigate={() => {
                        setOpen(false)
                        navigateTo?.('routines')
                      }}
                    />
                  ) : action.type === 'extra_workout_logged' ? (
                    <ExtraWorkoutLoggedCard
                      key={j}
                      action={action}
                      onNavigate={() => {
                        setOpen(false)
                        navigateTo?.('workouts')
                      }}
                    />
                  ) : (action.type === 'workout_logged' || action.type === 'workout_updated') ? (
                    <WorkoutLoggedCard
                      key={j}
                      action={action}
                      onNavigate={() => {
                        setOpen(false)
                        navigateTo?.('workouts')
                      }}
                    />
                  ) : null
                )}
              </div>
            ))}

            {messages.length === 1 && !loading && !insightLoading && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                {QUICK_ACTIONS.map(({ label, icon: Icon, type }) => (
                  <button
                    key={label}
                    onClick={() => type === 'insight' ? fetchInsight() : sendChip(label)}
                    style={{
                      width: '100%',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      border: '1px solid var(--gold)',
                      background: 'rgba(212,175,55,0.08)',
                      color: 'var(--gold)',
                      fontSize: '14px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'background 0.2s',
                      textAlign: 'left',
                      touchAction: 'manipulation',
                    }}
                  >
                    <Icon size={15} style={{ flexShrink: 0 }} />
                    {label}
                  </button>
                ))}
              </div>
            )}

            {(loading || insightLoading) && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div
            style={{
              padding: isMobile
                ? 'calc(12px + env(safe-area-inset-bottom)) 16px 12px'
                : '12px 16px',
              borderTop: '1px solid var(--gray-800)',
              display: 'flex',
              gap: '8px',
              alignItems: 'flex-end',
              flexShrink: 0,
              background: 'var(--gray-900)',
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Escribe tu pregunta..."
              disabled={loading}
              rows={1}
              inputMode="text"
              enterKeyHint="send"
              style={{
                flex: 1,
                background: 'var(--gray-800)',
                border: '1px solid var(--gray-700)',
                borderRadius: '14px',
                padding: '12px 16px',
                color: 'var(--white)',
                fontSize: '16px',
                resize: 'none',
                fontFamily: 'var(--font-body)',
                lineHeight: '1.4',
                maxHeight: '120px',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--gold)')}
              onBlur={(e) => (e.target.style.borderColor = 'var(--gray-700)')}
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                border: 'none',
                background: input.trim() && !loading ? 'var(--gold)' : 'var(--gray-700)',
                color: input.trim() && !loading ? 'var(--black)' : 'var(--gray-500)',
                cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.2s',
                touchAction: 'manipulation',
              }}
            >
              {loading ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={18} />}
            </button>
          </div>
        </div>
      )}

      {(!open || !isMobile) && (
        <button
          onClick={() => setOpen((v) => !v)}
          title="Coach IA"
          style={{
            position: 'fixed',
            bottom: 'calc(24px + env(safe-area-inset-bottom))',
            right: '16px',
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            border: 'none',
            background: open ? 'var(--gray-700)' : 'var(--gold)',
            color: open ? 'var(--gray-300)' : 'var(--black)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1001,
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
            transition: 'all 0.2s cubic-bezier(0.4,0,0.2,1)',
            touchAction: 'manipulation',
          }}
        >
          {open ? <X size={22} /> : <MessageCircle size={22} />}
        </button>
      )}
    </>
  )
}
