import React, { useEffect, useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
} from '@tanstack/react-table'
import { api } from '../shared/api'

export default function Explore() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // table controls
  const [globalFilter, setGlobalFilter] = useState('')
  const [sorting, setSorting] = useState([])
  const [columnVisibility, setColumnVisibility] = useState({})
  const [dense, setDense] = useState(false)
  const [pageSize, setPageSize] = useState(20)

  // debounce global filter
  const [pendingFilter, setPendingFilter] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setGlobalFilter(pendingFilter), 300)
    return () => clearTimeout(id)
  }, [pendingFilter])

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const data = await api('/conditions')
        if (!alive) return
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        console.error(e)
        setError('Failed to load conditions.')
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  const columns = useMemo(() => {
    const keys = rows[0] ? Object.keys(rows[0]) : []
    return keys.map(k => {
      const isNumeric = rows.every(r => r[k] === '' || !isNaN(Number(r[k])))
      return {
        header: k,
        accessorKey: k,
        enableSorting: true,
        sortingFn: isNumeric ? 'alphanumeric' : 'text',
        cell: info => {
          const v = info.getValue()
          if (v === '' || v === null || v === undefined) return <span className="text-slate-400">—</span>
          return String(v)
        },
      }
    })
  }, [rows])

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter, columnVisibility, pagination: { pageSize } },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize } },
  })

  const exportCSV = () => {
    const visibleCols = table.getAllLeafColumns().filter(c => c.getIsVisible())
    const headers = visibleCols.map(c => c.id)
    const data = table.getRowModel().rows.map(r =>
      visibleCols.map(c => {
        const v = r.getValue(c.id)
        // CSV-safe
        const s = v === null || v === undefined ? '' : String(v)
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
      }).join(',')
    )
    const csv = [headers.join(','), ...data].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'conditions_filtered.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Conditions Explorer</h2>
        <SkeletonToolbar />
        <SkeletonTable />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-2">Conditions Explorer</h2>
        <p className="text-sm text-red-600">{error}</p>
      </div>
    )
  }

  const rowPad = dense ? 'py-1.5' : 'py-2.5'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Conditions Explorer</h2>
        <div className="flex flex-wrap items-center gap-2">
          {/* Global Search */}
          <input
            className="border rounded px-3 py-2 text-sm"
            value={pendingFilter}
            onChange={e => setPendingFilter(e.target.value)}
            placeholder="Search all columns..."
          />
          {/* Page size */}
          <select
            className="border rounded px-2 py-2 text-sm"
            value={pageSize}
            onChange={e => { const n = Number(e.target.value); setPageSize(n); table.setPageSize(n) }}
            title="Rows per page"
          >
            {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}/page</option>)}
          </select>
          {/* Density */}
          <button
            onClick={() => setDense(d => !d)}
            className="px-3 py-2 border rounded text-sm"
            title="Toggle density"
          >
            {dense ? 'Comfort' : 'Dense'}
          </button>
          {/* Export */}
          <button
            onClick={exportCSV}
            className="px-3 py-2 border rounded text-sm bg-slate-900 text-white hover:bg-slate-800"
          >
            Export CSV
          </button>

          {/* Columns menu */}
          <div className="relative">
            <details className="group">
              <summary className="px-3 py-2 border rounded text-sm cursor-pointer list-none select-none">
                Columns
              </summary>
              <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-white shadow-lg p-2 z-10 max-h-80 overflow-auto">
                {table.getAllLeafColumns().map(col => (
                  <label key={col.id} className="flex items-center gap-2 px-2 py-1 text-sm">
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      onChange={col.getToggleVisibilityHandler()}
                    />
                    <span className="truncate">{col.columnDef.header}</span>
                  </label>
                ))}
              </div>
            </details>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-white overflow-auto">
        <table className={`min-w-full text-sm`}>
          <thead className="bg-slate-50 sticky top-0 z-10">
            {table.getHeaderGroups().map(hg => (
              <tr key={hg.id}>
                {hg.headers.map(h => (
                  <th
                    key={h.id}
                    className="px-3 py-2 text-left font-medium border-b whitespace-nowrap select-none"
                  >
                    {h.isPlaceholder ? null : (
                      <button
                        className="inline-flex items-center gap-1 hover:underline"
                        onClick={h.column.getToggleSortingHandler()}
                        title="Click to sort"
                      >
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <SortIcon dir={h.column.getIsSorted()} />
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={table.getAllLeafColumns().length} className="px-3 py-6 text-center text-slate-500">
                  No rows match your filters.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map(r => (
                <tr key={r.id} className="odd:bg-white even:bg-slate-50/50">
                  {r.getVisibleCells().map(c => (
                    <td
                      key={c.id}
                      className={`px-3 ${rowPad} border-b whitespace-nowrap`}
                      title={String(c.getValue() ?? '')}
                    >
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="px-3 py-1 border rounded" onClick={() => table.firstPage()} disabled={!table.getCanPreviousPage()}>⏮ First</button>
        <button className="px-3 py-1 border rounded" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>◀ Prev</button>
        <span className="text-sm">
          Page <strong>{table.getState().pagination.pageIndex + 1}</strong> of <strong>{table.getPageCount()}</strong>
        </span>
        <button className="px-3 py-1 border rounded" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>Next ▶</button>
        <button className="px-3 py-1 border rounded" onClick={() => table.lastPage?.()} disabled={!table.getCanNextPage()}>Last ⏭</button>
      </div>
    </div>
  )
}

/* ----------------- Helpers ----------------- */

function SortIcon({ dir }) {
  if (!dir) return <span className="text-slate-300">↕</span>
  if (dir === 'asc') return <span aria-label="ascending">↑</span>
  return <span aria-label="descending">↓</span>
}

function SkeletonToolbar() {
  return (
    <div className="flex items-center gap-2">
      <div className="h-9 w-48 bg-slate-200 rounded" />
      <div className="h-9 w-24 bg-slate-200 rounded" />
      <div className="h-9 w-20 bg-slate-200 rounded" />
      <div className="h-9 w-28 bg-slate-200 rounded" />
    </div>
  )
}

function SkeletonTable() {
  return (
    <div className="rounded-2xl border bg-white overflow-hidden animate-pulse">
      <div className="h-10 bg-slate-100" />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className={`h-10 ${i % 2 ? 'bg-slate-50' : 'bg-white'} border-t`} />
      ))}
    </div>
  )
}
