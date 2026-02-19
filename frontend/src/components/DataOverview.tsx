import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { useStore } from '../store/useStore'
import { getOverview } from '../api/client'
import { Database, Layers, Hash, Tag, AlertTriangle, CheckCircle } from 'lucide-react'

const card = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
})

export default function DataOverview() {
  const { session } = useStore()
  if (!session) return null

  const { data: overview } = useQuery({
    queryKey: ['overview', session.session_id],
    queryFn: () => getOverview(session.session_id),
  })

  const metrics = [
    { label: 'Total Rows',    value: session.rows.toLocaleString(),    icon: Database,  color: 'text-brand-400' },
    { label: 'Columns',       value: session.columns,                   icon: Layers,    color: 'text-blue-400' },
    { label: 'Numeric Cols',  value: session.numeric_cols.length,      icon: Hash,      color: 'text-emerald-400' },
    { label: 'Text Cols',     value: session.categorical_cols.length,  icon: Tag,       color: 'text-amber-400' },
  ]

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map(({ label, value, icon: Icon, color }, i) => (
          <motion.div key={label} className="metric-card" {...card(i * 0.07)}>
            <div className={`${color} mb-2`}><Icon size={18} /></div>
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-gray-500">{label}</p>
          </motion.div>
        ))}
      </div>

      {/* Data Quality */}
      <motion.div className="glass rounded-xl p-5" {...card(0.3)}>
        <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
          {overview?.missing_total > 0
            ? <AlertTriangle size={15} className="text-amber-400" />
            : <CheckCircle size={15} className="text-emerald-400" />}
          Data Quality
        </h3>
        {overview?.missing_total > 0 ? (
          <div className="space-y-2">
            {overview.missing_details.map((d: { column: string; missing: number; pct: number }) => (
              <div key={d.column} className="flex items-center gap-3">
                <span className="text-xs text-gray-400 w-32 truncate">{d.column}</span>
                <div className="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500/60 rounded-full"
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
                <span className="text-xs text-amber-400 w-12 text-right">{d.pct}%</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-emerald-400">No missing values — clean dataset!</p>
        )}
      </motion.div>

      {/* Data Preview */}
      <motion.div className="glass rounded-xl overflow-hidden" {...card(0.35)}>
        <div className="px-5 py-3 border-b border-white/[0.06]">
          <h3 className="font-semibold text-sm">Data Preview</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/[0.06]">
                {session.column_names.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-2.5 text-left text-gray-400 font-medium whitespace-nowrap"
                  >
                    {col}
                    <span className="ml-1 text-[10px] text-gray-600 font-mono">
                      {session.dtypes[col]}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {session.sample.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors"
                >
                  {session.column_names.map((col) => (
                    <td key={col} className="px-4 py-2 text-gray-300 whitespace-nowrap font-mono">
                      {String(row[col] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Stats Summary */}
      <motion.div className="glass rounded-xl overflow-hidden" {...card(0.4)}>
        <div className="px-5 py-3 border-b border-white/[0.06]">
          <h3 className="font-semibold text-sm">Statistical Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/[0.06]">
                <th className="px-4 py-2.5 text-left text-gray-400 font-medium">Stat</th>
                {session.numeric_cols.map((col) => (
                  <th key={col} className="px-4 py-2.5 text-right text-gray-400 font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {['count', 'mean', 'std', 'min', '25%', '50%', '75%', 'max'].map((stat) => (
                <tr key={stat} className="border-b border-white/[0.03] hover:bg-white/[0.02]">
                  <td className="px-4 py-2 text-gray-500 font-mono">{stat}</td>
                  {session.numeric_cols.map((col) => {
                    const val = session.stats[col]?.[stat]
                    return (
                      <td key={col} className="px-4 py-2 text-right text-gray-300 font-mono">
                        {val != null ? Number(val).toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  )
}
