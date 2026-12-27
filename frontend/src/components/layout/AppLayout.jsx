import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderKanban,
  GitBranch,
  Lightbulb,
  Users,
  Sparkles,
  Bell,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { api } from '../../api/client'
import Badge from '../ui/Badge'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/workflows', label: 'ForgePath', icon: GitBranch },
  { to: '/ideas', label: 'Ideas', icon: Lightbulb },
  { to: '/teams', label: 'Teams & Org', icon: Users },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/alerts', label: 'Alerts', icon: Bell, showAlertCount: true },
]

function AppLayout({ children }) {
  const { user, logout } = useAuth()
  const { connected } = useSocket()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [alertCount, setAlertCount] = useState(0)

  useEffect(() => {
    let active = true
    api
      .get('/dashboard/alerts')
      .then((res) => {
        if (active) setAlertCount(res.data.totalCount || 0)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [children])

  function handleLogout() {
    logout()
    navigate('/auth/login')
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <Link to="/dashboard" className="text-xl font-bold tracking-tight text-white">
          Dev<span className="text-blue-500">Forge</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-800 px-5 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        <p className="mt-0.5 truncate text-sm font-medium text-white">
          {user?.organization?.name || 'Organization'}
        </p>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          {connected ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-400">Live sync connected</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-slate-500" />
              <span>Standard sync</span>
            </>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, showAlertCount }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20'
                  : 'text-slate-400 border border-transparent hover:bg-slate-900 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </span>
            {showAlertCount && alertCount > 0 && (
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-400">
                {alertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-xl bg-slate-900 p-3">
          <p className="truncate text-sm font-medium text-white">{user?.name}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          <div className="mt-2">
            <Badge label={user?.role} value="STARTUP" />
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-950 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 h-full w-64 border-r border-slate-800 bg-slate-950">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-900 hover:text-white"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/dashboard" className="text-lg font-bold text-white">
            Dev<span className="text-blue-500">Forge</span>
          </Link>
          <Link to="/alerts" className="relative rounded-lg p-2 text-slate-300 hover:bg-slate-900">
            <Bell className="h-5 w-5" />
            {alertCount > 0 && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </Link>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}

export default AppLayout
