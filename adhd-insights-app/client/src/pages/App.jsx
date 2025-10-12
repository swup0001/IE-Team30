import React, { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Menu, X, Moon, Sun } from 'lucide-react'

export default function App() {
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.theme === 'dark')

  // sync dark mode with <html> class
  useEffect(() => {
    const root = document.documentElement
    if (dark) {
      root.classList.add('dark')
      localStorage.theme = 'dark'
    } else {
      root.classList.remove('dark')
      localStorage.theme = 'light'
    }
  }, [dark])

  const linkBase = "px-4 py-2 rounded-xl font-medium transition relative group"
  const linkActive = "text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900"
  const navLinks = [
    { to: '/', label: 'Dashboard', end: true },
    { to: '/explore', label: 'Conditions' },
    { to: '/factors', label: 'Factors' },
    { to: '/performance', label: 'Performance' },
    { to: '/treatment', label: 'Treatment' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/80 dark:bg-slate-900/70 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight">
              <span className="bg-gradient-to-r from-sky-600 to-indigo-600 bg-clip-text text-transparent dark:from-sky-400 dark:to-indigo-400">
                ADHD Insights
              </span>
            </h1>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex gap-2 items-center">
            {navLinks.map(({ to, label, end }) => (
              <NavLink
                key={to}
                end={end}
                to={to}
                className={({ isActive }) =>
                  `${linkBase} ${isActive ? linkActive : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/50'}`
                }
              >
                {label}
                <span
                  className="absolute bottom-1 left-1/2 w-0 h-0.5 bg-slate-900 dark:bg-slate-100 transition-all group-hover:w-2/3 group-hover:left-1/6"
                />
              </NavLink>
            ))}

            {/* Dark mode toggle */}
            <button
              onClick={() => setDark(d => !d)}
              className="ml-3 p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/50"
              title={dark ? 'Light mode' : 'Dark mode'}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </nav>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setOpen(o => !o)}
            className="md:hidden p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/50"
            aria-label="Toggle menu"
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>

        {/* Mobile Nav */}
        {open && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
            <nav className="flex flex-col items-start px-6 py-3 gap-1">
              {navLinks.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  end={end}
                  to={to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `${linkBase} w-full ${isActive ? linkActive : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/50'}`
                  }
                >
                  {label}
                </NavLink>
              ))}
              <button
                onClick={() => setDark(d => !d)}
                className="mt-2 flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/50"
              >
                {dark ? <Sun size={16}/> : <Moon size={16}/>}
                {dark ? 'Light mode' : 'Dark mode'}
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-6 py-10">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mx-auto max-w-7xl px-6 pb-10 text-sm text-slate-500 dark:text-slate-400">
        Built with <span className="font-semibold text-slate-800 dark:text-slate-200">React</span> +{' '}
        <span className="font-semibold text-slate-800 dark:text-slate-200">Express</span>. Data sourced from local CSVs.
      </footer>
    </div>
  )
}
