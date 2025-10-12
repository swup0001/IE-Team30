import React, { useEffect, useMemo, useState } from 'react'
import { api } from '../shared/api'
import {
  PieChart, Pie, Tooltip, ResponsiveContainer, Legend, Cell,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'

export default function Treatment() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // controls
  const [cat, setCat] = useState('')          // primary category
  const [metric, setMetric] = useState('count') // 'count' | <numeric column>
  const [groupBy, setGroupBy] = useState('')  // optional secondary category (for bars)
  const [topN, setTopN] = useState(8)         // show top N slices/categories; rest => "Other"
  const [sortBy, setSortBy] = useState('value') // 'value' | 'name'

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const data = await api('/treatment')
        if (!alive) return
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        console.error(e)
        setError('Failed to load treatment data.')
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  const { numericCols, catCols } = useMemo(() => {
    if (!rows.length) return { numericCols: [], catCols: [] }
    const keys = Object.keys(rows[0])
    const numeric = keys.filter(k => rows.every(r => r[k] === '' || !isNaN(Number(r[k]))))
    const categorical = keys.filter(k => !numeric.includes(k))
    return { numericCols: numeric, catCols: categorical }
  }, [rows])

  // sensible defaults
  useEffect(() => {
    if (!rows.length) return
    if (!cat) setCat(catCols[0] || '')
    if (metric !== 'count' && !numericCols.includes(metric)) setMetric('count')
  }, [rows, catCols, numericCols]) // eslint-disable-line

  // aggregation helpers
  const baseAgg = useMemo(() => {
    if (!cat) return []
    const m = new Map()
    for (const r of rows) {
      const key = safeCat(r[cat])
      const addVal = metric === 'count' ? 1 : toNum(r[metric])
      const curr = m.get(key) || 0
      m.set(key, curr + (isFiniteNum(addVal) ? addVal : 0))
    }
    let entries = Array.from(m.entries()).map(([name, value]) => ({ name, value }))
    entries = entries.sort(sortBy === 'name' ? (a,b)=>String(a.name).localeCompare(String(b.name)) : (a,b)=>b.value - a.value)

    // topN bucketing
    if (topN > 0 && entries.length > topN) {
      const head = entries.slice(0, topN)
      const tail = entries.slice(topN)
      const otherSum = tail.reduce((a,b)=>a+b.value,0)
      entries = [...head, { name: 'Other', value: otherSum }]
    }
    return entries
  }, [rows, cat, metric, sortBy, topN])

  // grouped agg for stacked bars (cat x groupBy)
  const groupedAgg = useMemo(() => {
    if (!cat || !groupBy) return []
    const m = new Map() // cat -> (group -> value)
    const groupsSet = new Set()
    for (const r of rows) {
      const key = safeCat(r[cat])
      const grp = safeCat(r[groupBy])
      groupsSet.add(grp)
      const addVal = metric === 'count' ? 1 : toNum(r[metric])
      const rowMap = m.get(key) || new Map()
      const curr = rowMap.get(grp) || 0
      rowMap.set(grp, curr + (isFiniteNum(addVal) ? addVal : 0))
      m.set(key, rowMap)
    }
    // sort cats by total desc; apply Top N + Other
    let cats = Array.from(m.entries()).map(([k, mm]) => ({
      name: k,
      total: Array.from(mm.values()).reduce((a,b)=>a+b,0),
      parts: mm
    })).sort((a,b)=>b.total - a.total)
    if (topN > 0 && cats.length > topN) {
      const head = cats.slice(0, topN)
      const tail = cats.slice(topN)
      // collapse tail into 'Other'
      const otherMap = new Map()
      for (const t of tail) for (const [g,val] of t.parts) {
        otherMap.set(g, (otherMap.get(g)||0)+val)
      }
      cats = [...head, { name:'Other', total: Array.from(otherMap.values()).reduce((a,b)=>a+b,0), parts: otherMap }]
    }
    const groups = Array.from(groupsSet.values()).sort()
    // build recharts rows
    const rowsOut = cats.map(c => {
      const row = { [cat]: c.name }
      for (const g of groups) row[g] = c.parts.get(g) || 0
      return row
    })
    return { data: rowsOut, groups }
  }, [rows, cat, groupBy, metric, topN])

  const totalValue = useMemo(() => baseAgg.reduce((a,b)=>a+b.value,0), [baseAgg])

  const exportCSV = () => {
    if (!cat) return
    let csv = ''
    if (!groupBy) {
      csv += ['Category', metric.toUpperCase()].join(',') + '\n'
      for (const r of baseAgg) {
        csv += [csvSafe(r.name), csvSafe(r.value)].join(',') + '\n'
      }
    } else {
      const hdr = [cat, ...(groupedAgg.groups || [])]
      csv += hdr.join(',') + '\n'
      for (const r of groupedAgg.data || []) {
        const line = [csvSafe(r[cat]), ...(groupedAgg.groups.map(g => csvSafe(r[g])))]
        csv += line.join(',') + '\n'
      }
    }
    downloadText(csv, 'treatment_aggregation.csv')
  }

  if (loading) return <Skeleton />
  if (error) {
    return (
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-2">Treatment Overview</h2>
        <p className="text-sm text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Treatment Overview</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Selector label="Category" value={cat} onChange={setCat} options={catCols} />
          <Selector
            label="Metric"
            value={metric}
            onChange={setMetric}
            options={['count', ...numericCols]}
          />
          <Selector label="Group by" value={groupBy} onChange={setGroupBy} options={['', ...catCols.filter(c => c !== cat)]} />
          <Selector label="Top N" value={String(topN)} onChange={v => setTopN(Number(v))} options={['5','8','12','0']} />
          <Selector label="Sort" value={sortBy} onChange={setSortBy} options={['value','name']} />
          <button onClick={exportCSV} className="px-3 py-2 border rounded text-sm bg-slate-900 text-white hover:bg-slate-800">
            Export CSV
          </button>
        </div>
      </div>

      {/* Main viz */}
      {!groupBy ? (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Donut */}
          <div className="rounded-2xl border bg-white p-2">
            <div className="h-96">
              {baseAgg.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={baseAgg}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={70}
                      outerRadius={140}
                      startAngle={90}
                      endAngle={-270}
                      label={({ name, value }) => `${truncate(name, 14)} • ${pct(value, totalValue)}`}
                    >
                      {baseAgg.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [v, n]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <Empty message="No categories found." />}
            </div>
            <div className="px-3 pb-3 text-sm text-slate-500">
              {metric === 'count' ? 'Showing category counts.' : `Summing by: ${metric}`}
            </div>
          </div>

          {/* Table-ish summary */}
          <div className="rounded-2xl border bg-white p-4">
            <h3 className="font-medium mb-2">Breakdown</h3>
            <div className="max-h-96 overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 border-b">Category</th>
                    <th className="text-right px-3 py-2 border-b">Value</th>
                    <th className="text-right px-3 py-2 border-b">%</th>
                  </tr>
                </thead>
                <tbody>
                  {baseAgg.map((r, i) => (
                    <tr key={r.name} className="odd:bg-white even:bg-slate-50/50">
                      <td className="px-3 py-2 border-b">
                        <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ background: palette[i % palette.length] }} />
                        {r.name}
                      </td>
                      <td className="px-3 py-2 border-b text-right">{formatNum(r.value)}</td>
                      <td className="px-3 py-2 border-b text-right">{pct(r.value, totalValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-xs text-slate-500 mt-2">Total: {formatNum(totalValue)}</div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border bg-white p-2">
          <div className="h-96">
            {(groupedAgg.data?.length ?? 0) > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupedAgg.data} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey={cat} tickFormatter={t => truncate(t, 12)} angle={-15} textAnchor="end" height={60} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  {groupedAgg.groups.map((g, i) => (
                    <Bar key={g} dataKey={g} stackId="s" fill={palette[i % palette.length]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            ) : <Empty message="No grouped data to display." />}
          </div>
          <div className="px-3 pb-3 text-sm text-slate-500">
            Stacked by <strong>{groupBy}</strong>. {metric === 'count' ? 'Using counts.' : `Summing: ${metric}`}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- UI bits ---------- */

function Selector({ label, value, onChange, options }) {
  return (
    <label className="text-sm flex items-center gap-2">
      <span className="text-slate-600">{label}</span>
      <select className="border rounded px-2 py-1" value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o} value={o}>{o || '—'}</option>)}
      </select>
    </label>
  )
}

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-6 w-64 bg-slate-200 rounded" />
      <div className="h-8 w-full bg-slate-200 rounded" />
      <div className="h-96 w-full bg-slate-200 rounded" />
    </div>
  )
}

function Empty({ message }) {
  return (
    <div className="h-full w-full flex items-center justify-center text-sm text-slate-500">
      {message}
    </div>
  )
}

/* ---------- utils ---------- */

/* ---------- utils ---------- */

const palette = ['#0ea5e9','#22c55e','#f59e0b','#ef4444','#8b5cf6','#14b8a6','#f97316','#64748b','#06b6d4','#84cc16']

// Add this missing function
function pct(value, total) {
  if (!isFinite(total) || total === 0) return '0%'
  const ratio = (Number(value) / total) * 100
  return `${ratio.toFixed(1)}%`
}

function toNum(v){ const n = Number(v); return isNaN(n) ? NaN : n }
function isFiniteNum(n){ return typeof n === 'number' && isFinite(n) }
function formatNum(n){ const num = Number(n); return isNaN(num) ? String(n) : num.toLocaleString() }
function truncate(s, len=14){ const t = String(s||''); return t.length>len ? t.slice(0,len-1)+'…' : t }
function csvSafe(s){ const v = s==null?'':String(s); return /[",\n]/.test(v) ? `"${v.replace(/"/g,'""')}"` : v }
function downloadText(text, filename){
  const blob = new Blob([text], { type:'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}
function safeCat(v){ return v==null || v==='' ? 'Unknown' : String(v) }
