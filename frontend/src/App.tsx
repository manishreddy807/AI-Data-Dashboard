import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from './store/useStore'
import Sidebar from './components/Sidebar'
import DataOverview from './components/DataOverview'
import ChartBuilder from './components/ChartBuilder'
import AIAnalysis from './components/AIAnalysis'
import QAChat from './components/QAChat'
import { BarChart3, TrendingUp, Sparkles, MessageSquare, Upload } from 'lucide-react'
import clsx from 'clsx'

const TABS = [
  { id: 'overview',  label: 'Overview',    icon: BarChart3  },
  { id: 'charts',    label: 'Visualize',   icon: TrendingUp },
  { id: 'analysis',  label: 'AI Analysis', icon: Sparkles   },
  { id: 'qa',        label: 'Q&A Chat',    icon: MessageSquare },
] as const

const fadeSlide = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -6 },
  transition: { duration: 0.2 },
}

export default function App() {
  const { session, activeTab, setActiveTab } = useStore()

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="shrink-0 px-6 py-3 border-b border-white/[0.06] bg-surface-1/60 backdrop-blur flex items-center gap-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => session && setActiveTab(id)}
              disabled={!session}
              className={clsx(
                'flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150',
                !session && 'opacity-30 cursor-not-allowed',
                activeTab === id && session
                  ? 'bg-brand-600/20 text-brand-400'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04]',
              )}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}

          {session && (
            <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-slow inline-block" />
              {session.filename}
              <span className="text-gray-600">·</span>
              {session.rows.toLocaleString()} rows
            </div>
          )}
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            {!session ? (
              <motion.div
                key="empty"
                {...fadeSlide}
                className="h-full flex flex-col items-center justify-center text-center gap-5"
              >
                <div className="w-20 h-20 rounded-3xl bg-brand-gradient flex items-center justify-center glow">
                  <Upload size={32} className="text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold gradient-text mb-2">AI Data Analysis Dashboard</h1>
                  <p className="text-gray-400 max-w-md">
                    Upload a CSV, Excel, JSON, PDF, TSV, or Parquet file using the sidebar,
                    then explore your data with AI-powered insights and interactive charts.
                  </p>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 max-w-2xl w-full">
                  {[
                    { label: 'Multi-format Upload', desc: 'CSV, Excel, PDF & more' },
                    { label: 'Interactive Charts', desc: 'Line, Bar, Pie, Heatmap…' },
                    { label: 'Multi-provider AI', desc: 'Gemini, Claude, OpenAI…' },
                    { label: 'Streaming Q&A', desc: 'Ask anything about your data' },
                  ].map((f) => (
                    <div key={f.label} className="glass rounded-xl p-4 text-left">
                      <p className="text-xs font-semibold text-gray-200 mb-1">{f.label}</p>
                      <p className="text-[11px] text-gray-500">{f.desc}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div key={activeTab} {...fadeSlide}>
                {activeTab === 'overview'  && <DataOverview />}
                {activeTab === 'charts'    && <ChartBuilder />}
                {activeTab === 'analysis'  && <AIAnalysis />}
                {activeTab === 'qa'        && <QAChat />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
