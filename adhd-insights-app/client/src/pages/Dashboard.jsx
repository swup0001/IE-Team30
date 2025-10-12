import React, { useEffect, useMemo, useState } from 'react'
import { api } from '../shared/api'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar
} from 'recharts'

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [perf, setPerf] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [trendCol, setTrendCol] = useState('')
  const [trendPoints, setTrendPoints] = useState(40) // how many points to show

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const [s, p] = await Promise.all([
          api('/summary'),
          api('/performance')
        ])
        if (!alive) return
        setSummary(s || {})
        setPerf(p || [])
        // prefer the first numeric col for performance trend
        const firstNum = s?.performance?.numeric_columns?.[0] || ''
        setTrendCol(firstNum)
      } catch (e) {
        console.error(e)
        setError('Failed to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  const kpis = useMemo(() => {
    if (!summary) return []
    return [
      { label: 'Rows (Conditions)', value: summary.conditions?.rows ?? 0 },
      { label: 'Rows (Factors)', value: summary.factors?.rows ?? 0 },
      { label: 'Rows (Performance)', value: summary.performance?.rows ?? 0 },
      { label: 'Rows (Treatment)', value: summary.treatment?.rows ?? 0 },
    ]
  }, [summary])

  const trendData = useMemo(() => {
    if (!(trendCol && perf?.length)) return []
    return perf
      .slice(0, trendPoints)
      .map((r, i) => ({ idx: i + 1, value: Number(r[trendCol]) || 0 }))
  }, [perf, trendCol, trendPoints])

  const numericPerfCols = summary?.performance?.numeric_columns || []

  if (loading) {
    return (
      <div className="space-y-8">
        <SkeletonKPIs />
        <div className="grid md:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold mb-2">Something went wrong</h2>
        <p className="text-sm text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <KpiCard
            key={i}
            label={k.label}
            value={k.value}
            accent={i}
          />
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid md:grid-cols-2 gap-6">
        {/* Performance Trend */}
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Performance Trend</h2>
            <div className="flex items-center gap-2">
              <label className="text-sm text-slate-600">Metric</label>
              <select
                className="border rounded px-2 py-1"
                value={trendCol}
                onChange={e => setTrendCol(e.target.value)}
              >
                <option value="">Select</option>
                {numericPerfCols.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <label className="text-sm text-slate-600">Points</label>
              <select
                className="border rounded px-2 py-1"
                value={trendPoints}
                onChange={e => setTrendPoints(Number(e.target.value))}
              >
                {[20, 40, 80, 120].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-500 mb-2">
            Showing first <strong>{trendPoints}</strong> rows of <strong>{trendCol || 'N/A'}</strong>.
          </p>

          <div className="h-72">
            {trendCol && trendData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="idx" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="Pick a numeric performance metric to see its trend." />
            )}
          </div>
        </div>

        {/* Top Groups */}
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold mb-2">Top Groups (Factors)</h2>
          <TopGroups />
        </div>
      </section>
    </div>
  )
}

/* ---------- Components ---------- */

function KpiCard({ label, value, accent = 0 }) {
  const accents = [
    'from-indigo-500/15 to-indigo-500/0 border-indigo-200',
    'from-emerald-500/15 to-emerald-500/0 border-emerald-200',
    'from-amber-500/15 to-amber-500/0 border-amber-200',
    'from-rose-500/15 to-rose-500/0 border-rose-200',
  ]
  const bg = accents[accent % accents.length]
  return (
    <div className={`rounded-2xl border bg-gradient-to-b ${bg} p-4 shadow-sm hover:shadow transition`}>
      <div className="text-sm text-slate-600">{label}</div>
      <div className="text-3xl font-bold mt-1">{formatNumber(value)}</div>
    </div>
  )
}

function SkeletonKPIs() {
  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
    </section>
  )
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm animate-pulse">
      <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
      <div className="h-6 w-32 bg-slate-200 rounded" />
    </div>
  )
}

function EmptyState({ message }) {
  return (
    <div className="h-full w-full flex items-center justify-center">
      <div className="text-sm text-slate-500">{message}</div>
    </div>
  )
}

function TopGroups() {
  const [rows, setRows] = useState([])
  const [field, setField] = useState('')
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const frows = await api('/factors')
        if (!alive) return
        setRows(frows || [])
        // choose a sensible default: first non-numeric column
        const keys = Object.keys(frows?.[0] || {})
        const guess = keys.find(k => frows.every(r => r[k] === '' || isNaN(Number(r[k])))) || keys[0] || ''
        setField(guess)
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    async function loadGroups() {
      if (!field) { setGroups([]); return }
      const data = await api(`/group?ds=factors&by=${encodeURIComponent(field)}`)
      if (!alive) return
      // sort desc by count and cap top 12 for readability
      const sorted = [...data].sort((a, b) => b.count - a.count).slice(0, 12)
      setGroups(sorted)
    }
    loadGroups()
    return () => { alive = false }
  }, [field])

  const factorKeys = useMemo(() => Object.keys(rows?.[0] || {}), [rows])

  if (loading) return <SkeletonCard />

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-slate-600">Group by</label>
        <select
          className="border rounded px-2 py-1"
          value={field}
          onChange={e => setField(e.target.value)}
        >
          {factorKeys.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>

      <div className="h-72">
        {groups.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={groups} margin={{ top: 8, right: 8, left: 8, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="key"
                tickFormatter={(t) => truncate(t, 12)}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={60}
              />
              <YAxis />
              <Tooltip formatter={(v, n, p) => [v, p?.payload?.key]} />
              <Bar dataKey="count" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState message="No groups to display for this field." />
        )}
      </div>
    </div>
  )
}

/* ---------- Utils ---------- */

function formatNumber(n) {
  if (n === null || n === undefined) return '—'
  const num = Number(n)
  if (isNaN(num)) return String(n)
  return num.toLocaleString()
}

function truncate(str, len = 12) {
  if (!str) return ''
  return String(str).length > len ? String(str).slice(0, len - 1) + '…' : String(str)
}
