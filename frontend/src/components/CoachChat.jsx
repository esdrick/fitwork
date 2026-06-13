import { useState, useRef, useEffect } from 'react'
import { coachService } from '../services/coach'
import { MessageCircle, X, Send, Loader2, Bot, User, ChevronDown, Sparkles } from 'lucide-react'

const WELCOME_MESSAGE = {
  role: 'assistant',
  content:
    '¡Hola! Soy FitCoach 💪\n\nTengo acceso a tus entrenamientos, nutrición y rutinas. ¿En qué te puedo ayudar?',
}

const QUICK_CHIPS = [
  '¿Debo ajustar mi plan esta semana?',
  '¿Hay señales de fatiga en mi historial?',
  '¿Qué me recomiendas para hoy?',
  '¿Cómo va mi progresión?',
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

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user'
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
            background: 'var(--gold)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '2px',
          }}
        >
          <Bot size={14} color="var(--black)" />
        </div>
      )}
      <div
        style={{
          maxWidth: '82%',
          padding: '10px 14px',
          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          background: isUser ? 'var(--gold)' : 'var(--gray-800)',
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

export default function CoachChat() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [insightLoading, setInsightLoading] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      inputRef.current?.focus()
    }
  }, [open, messages])

  const fetchInsight = async () => {
    if (insightLoading || loading) return
    setInsightLoading(true)
    setError('')
    try {
      const reply = await coachService.getInsight()
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
    } catch {
      setError('No se pudo obtener el análisis. Intenta de nuevo.')
    } finally {
      setInsightLoading(false)
    }
  }

  const sendChip = (text) => {
    setInput(text)
    // pequeño delay para que se vea el chip seleccionado antes de enviar
    setTimeout(() => {
      setInput('')
      const userMsg = { role: 'user', content: text }
      const newMessages = [...messages, userMsg]
      setMessages(newMessages)
      setLoading(true)
      setError('')
      const history = newMessages.slice(1).slice(0, -1).map((m) => ({ role: m.role, content: m.content }))
      coachService
        .chat(text, history)
        .then((reply) => setMessages((prev) => [...prev, { role: 'assistant', content: reply }]))
        .catch(() => setError('Error al conectar con el coach. Intenta de nuevo.'))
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
    setError('')

    try {
      // Historial sin el mensaje de bienvenida (no es parte del contexto del LLM)
      const history = newMessages
        .slice(1) // quitar welcome message
        .slice(0, -1) // quitar el último (se envía como message)
        .map((m) => ({ role: m.role, content: m.content }))

      const reply = await coachService.chat(text, history)
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
    } catch {
      setError('Error al conectar con el coach. Intenta de nuevo.')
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
      `}</style>

      {/* Panel del chat */}
      {open && (
        <div
          style={{
            position: 'fixed',
            bottom: '88px',
            right: '24px',
            width: '360px',
            height: '520px',
            background: 'var(--gray-900)',
            border: '1px solid var(--gray-700)',
            borderRadius: '16px',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 1000,
            boxShadow: '0 24px 48px rgba(0,0,0,0.5)',
            animation: 'coachSlideUp 0.2s ease-out',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid var(--gray-800)',
              background: 'var(--gray-900)',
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
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: 'var(--green)',
                      display: 'inline-block',
                    }}
                  />
                  IA activa
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gray-400)',
                cursor: 'pointer',
                display: 'flex',
                padding: '4px',
                borderRadius: '6px',
              }}
            >
              <ChevronDown size={18} />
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
              <MessageBubble key={i} msg={msg} />
            ))}

            {/* Botón de análisis adaptativo + chips (solo cuando no hay más mensajes) */}
            {messages.length === 1 && !loading && !insightLoading && (
              <div style={{ marginBottom: '12px' }}>
                <button
                  onClick={fetchInsight}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--gold)',
                    background: 'rgba(212,175,55,0.08)',
                    color: 'var(--gold)',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    marginBottom: '10px',
                    transition: 'background 0.2s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(212,175,55,0.15)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(212,175,55,0.08)')}
                >
                  <Sparkles size={14} />
                  Analizar mi semana
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      onClick={() => sendChip(chip)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--gray-700)',
                        background: 'var(--gray-800)',
                        color: 'var(--gray-300)',
                        fontSize: '12px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'border-color 0.2s, color 0.2s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--gray-500)'
                        e.currentTarget.style.color = 'var(--white)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'var(--gray-700)'
                        e.currentTarget.style.color = 'var(--gray-300)'
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(loading || insightLoading) && <TypingIndicator />}
            {error && (
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--red)',
                  textAlign: 'center',
                  padding: '8px',
                  background: 'rgba(192,57,43,0.08)',
                  borderRadius: '8px',
                  marginBottom: '8px',
                }}
              >
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div
            style={{
              padding: '12px 16px',
              borderTop: '1px solid var(--gray-800)',
              display: 'flex',
              gap: '8px',
              alignItems: 'flex-end',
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
              style={{
                flex: 1,
                background: 'var(--gray-800)',
                border: '1px solid var(--gray-700)',
                borderRadius: '12px',
                padding: '10px 14px',
                color: 'var(--white)',
                fontSize: '13px',
                resize: 'none',
                fontFamily: 'var(--font-body)',
                lineHeight: '1.4',
                maxHeight: '100px',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--gold)')}
              onBlur={(e) => (e.target.style.borderColor = 'var(--gray-700)')}
              onInput={(e) => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'
              }}
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                border: 'none',
                background: input.trim() && !loading ? 'var(--gold)' : 'var(--gray-700)',
                color: input.trim() && !loading ? 'var(--black)' : 'var(--gray-500)',
                cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.2s',
              }}
            >
              {loading ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />}
            </button>
          </div>
        </div>
      )}

      {/* Botón flotante */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Coach IA"
        style={{
          position: 'fixed',
          bottom: '24px',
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
          transform: open ? 'scale(0.9)' : 'scale(1)',
        }}
        onMouseEnter={(e) => !open && (e.currentTarget.style.transform = 'scale(1.08)')}
        onMouseLeave={(e) => (e.currentTarget.style.transform = open ? 'scale(0.9)' : 'scale(1)')}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </>
  )
}
