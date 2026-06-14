import { useState, useRef, useEffect } from 'react'
import { coachService } from '../services/coach'
import { MessageCircle, X, Send, Loader2, Bot, User, ChevronDown, Sparkles, CheckCircle, ArrowRight, Dumbbell, Zap, TrendingUp } from 'lucide-react'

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

// Parsea markdown básico: **negrita**, *itálica*, listas con - o •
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

    // Detectar línea de lista (- texto o • texto)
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

function inlineMarkdown(text) {
  // Procesa **negrita** y *itálica*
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
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 640)
  const [keyboardOffset, setKeyboardOffset] = useState(0)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth <= 640)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])

  // Ajusta el panel cuando el teclado virtual aparece en móvil
  useEffect(() => {
    if (!isMobile || !open) {
      setKeyboardOffset(0)
      return
    }
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const offset = window.innerHeight - vv.height - vv.offsetTop
      setKeyboardOffset(Math.max(0, offset))
    }
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    update()
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      setKeyboardOffset(0)
    }
  }, [isMobile, open])

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      inputRef.current?.focus()
      if (isMobile) document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open, messages, isMobile])

  const addErrorBubble = (text) =>
    setMessages((prev) => [...prev, { role: 'assistant', content: text, isError: true }])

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
    setTimeout(() => {
      const userMsg = { role: 'user', content: text }
      const newMessages = [...messages, userMsg]
      setMessages(newMessages)
      setLoading(true)
      const history = newMessages.slice(1).slice(0, -1).map((m) => ({ role: m.role, content: m.content }))
      coachService
        .chat(text, history)
        .then(({ response, actions }) =>
          setMessages((prev) => [...prev, { role: 'assistant', content: response, actions }])
        )
        .catch(() => addErrorBubble('❌ Error de conexión con el servidor. Intenta de nuevo.'))
        .finally(() => setLoading(false))
    }, 50)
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
      const history = newMessages
        .slice(1)
        .slice(0, -1)
        .map((m) => ({ role: m.role, content: m.content }))

      const { response, actions } = await coachService.chat(text, history)
      setMessages((prev) => [...prev, { role: 'assistant', content: response, actions }])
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
        bottom: keyboardOffset,
        width: '100%',
        borderRadius: 0,
        animation: 'coachSlideUpMobile 0.28s cubic-bezier(0.32,0.72,0,1)',
      }
    : {
        bottom: '88px',
        right: '24px',
        width: 'min(520px, calc(100vw - 48px))',
        height: 'min(720px, calc(100vh - 110px))',
        borderRadius: '20px',
        animation: 'coachSlideUpDesktop 0.22s ease-out',
      }

  return (
    <>
      <style>{`
        @keyframes coachPulse {
          0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
        @keyframes coachSlideUpMobile {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes coachSlideUpDesktop {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {/* Panel del chat */}
      {open && (
        <div
          style={{
            position: 'fixed',
            background: 'var(--gray-900)',
            border: isMobile ? 'none' : '1px solid var(--gray-700)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 1000,
            boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
            overflow: 'hidden',
            ...panelStyle,
          }}
        >
          {/* Handle bar en móvil */}
          {isMobile && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 'calc(10px + env(safe-area-inset-top)) 0 4px' }}>
              <div style={{ width: '36px', height: '4px', borderRadius: '2px', background: 'var(--gray-600)' }} />
            </div>
          )}

          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: isMobile ? '10px 20px 14px' : '16px 20px',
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
                padding: '10px',
                borderRadius: '10px',
                transition: 'background 0.15s',
                touchAction: 'manipulation',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--gray-700)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--gray-800)')}
            >
              {isMobile ? <ChevronDown size={20} /> : <X size={16} />}
            </button>
          </div>

          {/* Mensajes */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--gray-700) transparent',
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
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(212,175,55,0.16)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(212,175,55,0.08)')}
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
              padding: isMobile && keyboardOffset === 0
                ? '12px 16px calc(12px + env(safe-area-inset-bottom))'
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
                touchAction: 'manipulation',
              }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--gold)')}
              onBlur={(e) => (e.target.style.borderColor = 'var(--gray-700)')}
              onInput={(e) => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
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

      {/* Botón flotante — se oculta en móvil cuando el chat está abierto */}
      {(!open || !isMobile) && (
        <button
          onClick={() => setOpen((v) => !v)}
          title="Coach IA"
          style={{
            position: 'fixed',
            bottom: 'calc(24px + env(safe-area-inset-bottom))',
            right: '24px',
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
          onMouseEnter={(e) => !open && (e.currentTarget.style.transform = 'scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          {open ? <X size={22} /> : <MessageCircle size={22} />}
        </button>
      )}
    </>
  )
}
