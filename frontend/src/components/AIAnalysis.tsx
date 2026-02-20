import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import { useStore } from '../store/useStore'
import { streamAnalysis, synthesizeSpeech } from '../api/client'
import { ANALYSIS_TYPES } from '../types'
import { Sparkles, ChevronDown, AlertCircle, Volume2, VolumeX } from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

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

export default function AIAnalysis() {
  const { session, providerConfig } = useStore()
  const [analysisType, setAnalysisType] = useState(ANALYSIS_TYPES[0])
  const [customPrompt, setCustomPrompt] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [result, setResult] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const speakResult = async () => {
    if (isSpeaking) {
      audioRef.current?.pause()
      audioRef.current = null
      setIsSpeaking(false)
      return
    }
    setIsSpeaking(true)
    try {
      const blob = await synthesizeSpeech(stripMarkdown(result), providerConfig.api_key)
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => { setIsSpeaking(false); URL.revokeObjectURL(url) }
      audio.onerror = () => { setIsSpeaking(false); URL.revokeObjectURL(url) }
      await audio.play()
    } catch (e: unknown) {
      setIsSpeaking(false)
      toast.error(e instanceof Error ? e.message : 'Speech playback failed')
    }
  }

  const isReady =
    session &&
    (providerConfig.provider === 'Ollama (Local)' || providerConfig.api_key)

  const run = async () => {
    if (!session) return
    setResult('')
    setDone(false)
    setError('')
    setStreaming(true)

    await streamAnalysis(
      {
        session_id: session.session_id,
        analysis_type: analysisType,
        custom_prompt: customPrompt,
        provider: providerConfig.provider,
        model: providerConfig.model,
        api_key: providerConfig.api_key,
      },
      (chunk) => setResult((prev) => prev + chunk),
      () => { setDone(true); setStreaming(false) },
      (err) => {
        setError(err)
        setStreaming(false)
        toast.error('Analysis failed')
      },
    )
  }

  if (!session) return null

  return (
    <div className="space-y-5">
      {/* Config panel */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-xl p-5"
      >
        <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
          <Sparkles size={15} className="text-brand-400" />
          AI Analysis
          <span className="ml-auto text-[10px] text-gray-500 font-normal bg-surface-3 px-2 py-0.5 rounded-full">
            {providerConfig.model.split('/').pop()}
          </span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Analysis Type</label>
            <div className="relative">
              <select
                className="select-field text-sm pr-8"
                value={analysisType}
                onChange={(e) => setAnalysisType(e.target.value)}
              >
                {ANALYSIS_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-end">
            {!isReady ? (
              <div className="flex items-center gap-2 text-xs text-amber-400">
                <AlertCircle size={13} />
                {!session ? 'Upload a file first' : 'Set your API key in the sidebar'}
              </div>
            ) : (
              <button
                onClick={run}
                disabled={streaming}
                className="btn-primary flex items-center gap-2"
              >
                <Sparkles size={14} />
                {streaming ? 'Analyzing…' : 'Run Analysis'}
              </button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {analysisType === 'Custom Analysis' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 overflow-hidden"
            >
              <textarea
                className="input-field resize-none h-20 text-sm"
                placeholder="Describe what you want to analyze…"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Result */}
      <AnimatePresence>
        {(result || streaming) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className={clsx(
                'w-2 h-2 rounded-full',
                streaming ? 'bg-brand-500 animate-pulse' : 'bg-emerald-400',
              )} />
              <h3 className="font-semibold text-sm">
                {streaming ? 'Generating report…' : 'Analysis Report'}
              </h3>
              {done && (
                <button
                  onClick={speakResult}
                  className="ml-auto flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-400 transition-colors"
                  title={isSpeaking ? 'Stop' : 'Read aloud'}
                >
                  {isSpeaking ? <><VolumeX size={13} /> Stop</> : <><Volume2 size={13} /> Read aloud</>}
                </button>
              )}
            </div>

            <div className={clsx(
              'prose prose-invert prose-sm max-w-none text-gray-300',
              streaming && !done && 'cursor-blink',
            )}>
              <ReactMarkdown
                components={{
                  h1: ({ children }) => <h1 className="text-lg font-bold text-white mb-2">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-base font-semibold text-white mt-4 mb-2">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-semibold text-gray-200 mt-3 mb-1">{children}</h3>,
                  p: ({ children }) => <p className="text-gray-300 leading-relaxed mb-2">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc list-inside space-y-1 mb-2 text-gray-300">{children}</ul>,
                  li: ({ children }) => <li className="text-gray-300">{children}</li>,
                  strong: ({ children }) => <strong className="text-brand-400 font-semibold">{children}</strong>,
                  code: ({ children }) => (
                    <code className="bg-surface-3 text-brand-300 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
                  ),
                }}
              >
                {result}
              </ReactMarkdown>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="glass rounded-xl p-4 border border-red-500/20">
          <p className="text-sm text-red-400 flex items-center gap-2">
            <AlertCircle size={14} /> {error}
          </p>
        </div>
      )}
    </div>
  )
}
