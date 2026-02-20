import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import { useStore } from '../store/useStore'
import { streamQA, transcribeAudio, synthesizeSpeech } from '../api/client'
import { Send, Bot, User, AlertCircle, MessageSquare, Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
}

const EXAMPLE_QUESTIONS = [
  'What are the top 5 values by the highest column?',
  'Summarize the distribution of the data.',
  'Are there any correlations between numeric columns?',
  'What trends do you see in this dataset?',
]

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/#{1,6}\s+/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .trim()
}

export default function QAChat() {
  const { session, providerConfig } = useStore()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const isReady =
    session &&
    (providerConfig.provider === 'Ollama (Local)' || providerConfig.api_key)

  const send = async (question: string) => {
    if (!question.trim() || loading || !session) return

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: question }
    const botId = (Date.now() + 1).toString()
    const botMsg: Message = { id: botId, role: 'assistant', content: '', streaming: true }

    setMessages((prev) => [...prev, userMsg, botMsg])
    setInput('')
    setLoading(true)

    await streamQA(
      {
        session_id: session.session_id,
        question,
        provider: providerConfig.provider,
        model: providerConfig.model,
        api_key: providerConfig.api_key,
      },
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) => m.id === botId ? { ...m, content: m.content + chunk } : m)
        )
      },
      () => {
        setMessages((prev) =>
          prev.map((m) => m.id === botId ? { ...m, streaming: false } : m)
        )
        setLoading(false)
      },
      (err) => {
        setMessages((prev) =>
          prev.map((m) => m.id === botId ? { ...m, content: `Error: ${err}`, streaming: false } : m)
        )
        setLoading(false)
        toast.error('Failed to get answer')
      },
    )
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunksRef.current = []
      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setIsTranscribing(true)
        try {
          const text = await transcribeAudio(blob, providerConfig.api_key)
          setInput(text)
        } catch (e: unknown) {
          toast.error(e instanceof Error ? e.message : 'Transcription failed')
        } finally {
          setIsTranscribing(false)
        }
      }
      recorder.start()
      mediaRecorderRef.current = recorder
      setIsRecording(true)
    } catch {
      toast.error('Microphone access denied')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    mediaRecorderRef.current = null
    setIsRecording(false)
  }

  const speakMessage = async (text: string, id: string) => {
    if (speakingId === id) {
      audioRef.current?.pause()
      audioRef.current = null
      setSpeakingId(null)
      return
    }
    audioRef.current?.pause()
    setSpeakingId(id)
    try {
      const blob = await synthesizeSpeech(stripMarkdown(text), providerConfig.api_key)
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => { setSpeakingId(null); URL.revokeObjectURL(url) }
      audio.onerror = () => { setSpeakingId(null); URL.revokeObjectURL(url) }
      await audio.play()
    } catch (e: unknown) {
      setSpeakingId(null)
      toast.error(e instanceof Error ? e.message : 'Speech playback failed')
    }
  }

  if (!session) return null

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] min-h-[500px]">
      {/* Header */}
      <div className="glass rounded-t-xl px-5 py-3 border-b border-white/[0.06] flex items-center gap-2">
        <MessageSquare size={15} className="text-brand-400" />
        <span className="font-semibold text-sm">Q&A Chat</span>
        <span className="ml-auto text-[10px] text-gray-500 bg-surface-3 px-2 py-0.5 rounded-full">
          {providerConfig.model.split('/').pop()}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto glass px-5 py-4 space-y-4 rounded-none">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="h-full flex flex-col items-center justify-center gap-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center glow">
              <Bot size={22} className="text-white" />
            </div>
            <div>
              <p className="font-semibold text-gray-200 mb-1">Ask anything about your data</p>
              <p className="text-xs text-gray-500">The AI will analyze your dataset and answer in natural language</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 w-full max-w-lg">
              {EXAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  disabled={!isReady || loading}
                  className="glass-hover rounded-lg px-3 py-2 text-xs text-gray-400 text-left transition-all disabled:opacity-40"
                >
                  {q}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={clsx('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center shrink-0 mt-0.5 glow-sm">
                  <Bot size={13} className="text-white" />
                </div>
              )}
              <div
                className={clsx(
                  'max-w-[75%] rounded-2xl px-4 py-3 text-sm',
                  msg.role === 'user'
                    ? 'bg-brand-600/30 border border-brand-500/20 text-gray-100 rounded-tr-sm'
                    : 'glass border border-white/[0.06] text-gray-200 rounded-tl-sm',
                )}
              >
                {msg.role === 'assistant' ? (
                  <div className={clsx('prose prose-invert prose-sm max-w-none', msg.streaming && !msg.content && 'cursor-blink')}>
                    {msg.content ? (
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => <p className="text-gray-300 mb-1 last:mb-0">{children}</p>,
                          strong: ({ children }) => <strong className="text-brand-400">{children}</strong>,
                          code: ({ children }) => (
                            <code className="bg-surface-3 text-brand-300 px-1 rounded text-xs font-mono">{children}</code>
                          ),
                          ul: ({ children }) => <ul className="list-disc list-inside space-y-0.5">{children}</ul>,
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    ) : (
                      <span className="text-gray-500 text-xs cursor-blink">Thinking</span>
                    )}
                    {/* TTS button */}
                    {!msg.streaming && msg.content && (
                      <button
                        onClick={() => speakMessage(msg.content, msg.id)}
                        className="mt-2 flex items-center gap-1 text-[10px] text-gray-500 hover:text-brand-400 transition-colors"
                        title={speakingId === msg.id ? 'Stop' : 'Read aloud'}
                      >
                        {speakingId === msg.id
                          ? <><VolumeX size={11} /> Stop</>
                          : <><Volume2 size={11} /> Read aloud</>
                        }
                      </button>
                    )}
                  </div>
                ) : (
                  msg.content
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-surface-3 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                  <User size={13} className="text-gray-400" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="glass rounded-b-xl px-4 py-3 border-t border-white/[0.06]">
        {!isReady && (
          <div className="flex items-center gap-2 text-xs text-amber-400 mb-2">
            <AlertCircle size={12} />
            {!session ? 'Upload a file to start chatting' : 'Set your API key in the sidebar'}
          </div>
        )}
        <form
          onSubmit={(e) => { e.preventDefault(); send(input) }}
          className="flex gap-2"
        >
          {/* Mic button (Whisper STT — requires OpenAI key) */}
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={loading || isTranscribing || !isReady}
            title={isRecording ? 'Stop recording' : 'Speak your question (requires OpenAI key)'}
            className={clsx(
              'px-3 py-2 rounded-lg border transition-all disabled:opacity-40',
              isRecording
                ? 'bg-red-500/20 border-red-500/40 text-red-400 animate-pulse'
                : 'glass-hover border-white/10 text-gray-400 hover:text-brand-400',
            )}
          >
            {isTranscribing
              ? <span className="text-[10px] text-gray-400">…</span>
              : isRecording ? <MicOff size={15} /> : <Mic size={15} />
            }
          </button>
          <input
            className="input-field flex-1 text-sm"
            placeholder={isRecording ? 'Recording… click mic to stop' : 'Ask a question about your data…'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading || !isReady || isRecording}
          />
          <button
            type="submit"
            disabled={loading || !input.trim() || !isReady}
            className="btn-primary px-3 py-2"
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  )
}
