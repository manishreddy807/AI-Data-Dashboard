import { useState } from 'react'
import { motion } from 'framer-motion'
import { useMutation } from '@tanstack/react-query'
import {
  LineChart, Line, BarChart, Bar, ScatterChart, Scatter,
  AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { useStore } from '../store/useStore'
import { getChartData } from '../api/client'
import { BarChart2, TrendingUp, Play } from 'lucide-react'
import toast from 'react-hot-toast'

const CHART_TYPES = [
  'Line Chart', 'Bar Chart', 'Area Chart', 'Scatter Plot',
  'Pie Chart', 'Histogram', 'Box Plot', 'Heatmap',
]

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#84cc16']

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: string | number }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs border border-white/10">
      {label && <p className="text-gray-400 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-white font-medium">
          {p.name}: <span className="text-brand-400">{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </p>
      ))}
    </div>
  )
}

export default function ChartBuilder() {
  const { session } = useStore()
  const [chartType, setChartType] = useState('Bar Chart')
  const [x, setX] = useState(session?.column_names[0] || '')
  const [y, setY] = useState(session?.numeric_cols[0] || '')
  const [colorBy, setColorBy] = useState('')
  const [names, setNames] = useState(session?.categorical_cols[0] || '')
  const [values, setValues] = useState(session?.numeric_cols[0] || '')
  const [bins, setBins] = useState(30)
  const [chartData, setChartData] = useState<unknown>(null)

  const mutation = useMutation({
    mutationFn: () =>
      getChartData({
        session_id: session!.session_id,
        chart_type: chartType,
        x, y, color_by: colorBy || undefined,
        names, values, bins,
      }),
    onSuccess: (data) => setChartData(data),
    onError: () => toast.error('Failed to generate chart'),
  })

  if (!session) return null

  const numCols = session.numeric_cols
  const catCols = session.categorical_cols
  const allCols = session.column_names

  const needsXY = ['Line Chart', 'Bar Chart', 'Area Chart', 'Scatter Plot', 'Box Plot', 'Histogram'].includes(chartType)
  const needsPie = chartType === 'Pie Chart'

  const renderChart = () => {
    if (!chartData) return null
    const d = chartData as { data: Record<string, unknown>[]; x?: string; y?: string; columns?: string[] }

    if (chartType === 'Line Chart') {
      return (
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={d.data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey={x} stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12, color: '#9ca3af' }} />
            <Line type="monotone" dataKey={y} stroke="#8b5cf6" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Bar Chart') {
      return (
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={d.data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey={x} stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey={y} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Area Chart') {
      return (
        <ResponsiveContainer width="100%" height={360}>
          <AreaChart data={d.data}>
            <defs>
              <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey={x} stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey={y} stroke="#8b5cf6" fill="url(#grad)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Scatter Plot') {
      return (
        <ResponsiveContainer width="100%" height={360}>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey={x} name={x} stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <YAxis dataKey={y} name={y} stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
            <Scatter data={d.data as Record<string, unknown>[]} fill="#8b5cf6" opacity={0.7} />
          </ScatterChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Pie Chart') {
      const pieData = d.data as { name: string; value: number }[]
      return (
        <ResponsiveContainer width="100%" height={360}>
          <PieChart>
            <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={140}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
              labelLine={{ stroke: '#6b7280' }}
            >
              {pieData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Histogram') {
      const histData = d.data as { bin: string; count: number }[]
      return (
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={histData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="bin" stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )
    }
    if (chartType === 'Heatmap') {
      const cols = d.columns as string[]
      const rows = d.data as { x: string; y: string; value: number }[][]
      return (
        <div className="overflow-x-auto">
          <div className="min-w-max">
            <div className="grid text-xs" style={{ gridTemplateColumns: `80px repeat(${cols.length}, 60px)` }}>
              <div />
              {cols.map((c) => (
                <div key={c} className="text-center text-gray-500 pb-1 truncate px-1" title={c}>{c}</div>
              ))}
              {rows.flat().map((cell, i) => {
                const isRowStart = i % cols.length === 0
                return (
                  <>
                    {isRowStart && (
                      <div key={`label-${i}`} className="text-gray-500 truncate pr-2 flex items-center" title={cell.y}>
                        {cell.y}
                      </div>
                    )}
                    <div
                      key={`cell-${i}`}
                      className="w-[60px] h-[60px] flex items-center justify-center text-[11px] font-mono rounded"
                      style={{
                        background: `rgba(139, 92, 246, ${Math.abs(cell.value)})`,
                        color: Math.abs(cell.value) > 0.5 ? '#fff' : '#9ca3af',
                      }}
                    >
                      {cell.value.toFixed(2)}
                    </div>
                  </>
                )
              })}
            </div>
          </div>
        </div>
      )
    }
    if (chartType === 'Box Plot') {
      const boxData = d.data as { category: string; min: number; q1: number; median: number; q3: number; max: number }[]
      return (
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={boxData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="category" stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="median" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Median" />
            <Bar dataKey="q3" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Q3" />
          </BarChart>
        </ResponsiveContainer>
      )
    }
    return null
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-xl p-5"
      >
        <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
          <BarChart2 size={15} className="text-brand-400" />
          Chart Builder
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {/* Chart Type */}
          <div className="col-span-2 md:col-span-1">
            <label className="text-xs text-gray-500 mb-1 block">Chart Type</label>
            <select className="select-field text-xs" value={chartType} onChange={(e) => { setChartType(e.target.value); setChartData(null) }}>
              {CHART_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>

          {needsXY && chartType !== 'Histogram' && (
            <>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">X Axis</label>
                <select className="select-field text-xs" value={x} onChange={(e) => setX(e.target.value)}>
                  {allCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Y Axis</label>
                <select className="select-field text-xs" value={y} onChange={(e) => setY(e.target.value)}>
                  {numCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Color By</label>
                <select className="select-field text-xs" value={colorBy} onChange={(e) => setColorBy(e.target.value)}>
                  <option value="">None</option>
                  {catCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </>
          )}

          {chartType === 'Histogram' && (
            <>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Column</label>
                <select className="select-field text-xs" value={x} onChange={(e) => setX(e.target.value)}>
                  {numCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Bins: {bins}</label>
                <input type="range" min={5} max={100} value={bins} onChange={(e) => setBins(+e.target.value)}
                  className="w-full accent-brand-500 mt-1" />
              </div>
            </>
          )}

          {needsPie && (
            <>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Names</label>
                <select className="select-field text-xs" value={names} onChange={(e) => setNames(e.target.value)}>
                  {catCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Values</label>
                <select className="select-field text-xs" value={values} onChange={(e) => setValues(e.target.value)}>
                  {numCols.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </>
          )}
        </div>

        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="btn-primary mt-4 flex items-center gap-2 text-sm"
        >
          <Play size={13} />
          {mutation.isPending ? 'Generating…' : 'Generate Chart'}
        </button>
      </motion.div>

      {/* Chart */}
      {chartData && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass rounded-xl p-5"
        >
          <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
            <TrendingUp size={15} className="text-brand-400" />
            {chartType}
          </h3>
          {renderChart()}
        </motion.div>
      )}
    </div>
  )
}
