import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDropzone } from 'react-dropzone'
import { useStore } from '../store/useStore'
import { uploadFile } from '../api/client'
import { PROVIDERS, FILE_ACCEPT } from '../types'
import toast from 'react-hot-toast'
import {
  BarChart3, Upload, ChevronDown, Eye, EyeOff,
  FileText, Cpu, Sparkles, X, FileUp,
} from 'lucide-react'
import clsx from 'clsx'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'charts',   label: 'Visualize', icon: BarChart3 },
  { id: 'analysis', label: 'AI Analysis', icon: Sparkles },
  { id: 'qa',       label: 'Q&A Chat', icon: FileText },
] as const

export default function Sidebar() {
  const { session, setSession, providerConfig, setProviderConfig, activeTab, setActiveTab } = useStore()
  const [uploading, setUploading] = useState(false)
  const [showKey, setShowKey] = useState(false)

  const provider = PROVIDERS[providerConfig.provider]

  const onDrop = async (files: File[]) => {
    if (!files[0]) return
    setUploading(true)
    try {
      const result = await uploadFile(files[0])
      setSession(result)
      setActiveTab('overview')
      toast.success(`Loaded ${result.rows.toLocaleString()} rows from ${result.filename}`)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Upload failed'
      toast.error(msg)
    } finally {
      setUploading(false)
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: FILE_ACCEPT,
    maxFiles: 1,
  })

  return (
    <aside className="w-72 shrink-0 h-screen flex flex-col bg-surface-1 border-r border-white/[0.06] overflow-y-auto">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center glow-sm">
            <Cpu size={16} className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-sm leading-none">AI Dashboard</p>
            <p className="text-xs text-gray-500 mt-0.5">Data Analysis Studio</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      {session && (
        <nav className="px-3 pt-4">
          <p className="section-title px-2">Navigation</p>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 mb-1',
                activeTab === id
                  ? 'bg-brand-600/20 text-brand-400 border border-brand-500/30'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04]',
              )}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
      )}

      <div className="flex-1 px-3 py-4 space-y-4">
        {/* File Upload */}
        <div>
          <p className="section-title px-2">Data Source</p>

          {session ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-3 relative"
            >
              <button
                onClick={() => setSession(null)}
                className="absolute top-2 right-2 text-gray-500 hover:text-red-400 transition-colors"
              >
                <X size={14} />
              </button>
              <div className="flex items-center gap-2 mb-2">
                <FileUp size={14} className="text-brand-400" />
                <span className="text-xs font-medium text-gray-200 truncate pr-4">{session.filename}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
                <span>{session.rows.toLocaleString()} rows</span>
                <span>{session.columns} columns</span>
                <span className="uppercase text-brand-400/80 font-mono">{session.file_type}</span>
              </div>
            </motion.div>
          ) : (
            <div
              {...getRootProps()}
              className={clsx(
                'rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all duration-200',
                isDragActive
                  ? 'border-brand-500 bg-brand-500/10'
                  : 'border-white/10 hover:border-brand-500/50 hover:bg-white/[0.02]',
                uploading && 'opacity-60 pointer-events-none',
              )}
            >
              <input {...getInputProps()} />
              <Upload size={22} className="mx-auto mb-2 text-gray-500" />
              {uploading ? (
                <p className="text-xs text-brand-400 animate-pulse">Uploading…</p>
              ) : (
                <>
                  <p className="text-xs text-gray-300 font-medium">Drop file here</p>
                  <p className="text-[10px] text-gray-600 mt-1">CSV, Excel, JSON, PDF, TSV, Parquet</p>
                </>
              )}
            </div>
          )}
        </div>

        {/* AI Provider */}
        <div>
          <p className="section-title px-2">AI Provider</p>
          <div className="space-y-2">
            {/* Provider select */}
            <div className="relative">
              <select
                className="select-field pr-8 text-xs"
                value={providerConfig.provider}
                onChange={(e) => {
                  const p = e.target.value
                  setProviderConfig({
                    provider: p,
                    model: PROVIDERS[p].models[0],
                    api_key: '',
                  })
                }}
              >
                {Object.keys(PROVIDERS).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>

            {/* Model select */}
            <div className="relative">
              <select
                className="select-field pr-8 text-xs"
                value={providerConfig.model}
                onChange={(e) => setProviderConfig({ model: e.target.value })}
              >
                {provider.models.map((m) => (
                  <option key={m} value={m}>{m.split('/').pop()}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>

            {/* API Key */}
            <AnimatePresence>
              {provider.needsKey && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="relative overflow-hidden"
                >
                  <input
                    className="input-field pr-9 text-xs"
                    type={showKey ? 'text' : 'password'}
                    placeholder="Enter API Key…"
                    value={providerConfig.api_key}
                    onChange={(e) => setProviderConfig({ api_key: e.target.value })}
                  />
                  <button
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Status indicator */}
            <div className="flex items-center gap-1.5 px-1">
              <div className={clsx(
                'w-1.5 h-1.5 rounded-full',
                (!provider.needsKey || providerConfig.api_key)
                  ? 'bg-emerald-400 animate-pulse-slow'
                  : 'bg-gray-600',
              )} />
              <span className="text-[10px] text-gray-500">
                {!provider.needsKey
                  ? 'No key required'
                  : providerConfig.api_key
                    ? 'API key set'
                    : 'API key required'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-white/[0.06]">
        <p className="text-[10px] text-gray-600 text-center">
          Powered by CrewAI · FastAPI · React
        </p>
      </div>
    </aside>
  )
}
