import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FolderKanban,
  AlertTriangle,
  CheckCircle2,
  Users,
  Sparkles,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import Badge from '../components/ui/Badge'
import ScoreRing from '../components/ui/ScoreRing'

function Dashboard() {
  const { user } = useAuth()
  const { socket } = useSocket()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadSummary() {
    try {
      const res = await api.get('/dashboard/summary')
      setData(res.data)
      setError('')
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api
      .get('/dashboard/summary')
      .then((res) => {
        if (active) {
          setData(res.data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!socket) return undefined
    const refresh = () => {
      loadSummary()
    }
    socket.on('activity:new', refresh)
    return () => socket.off('activity:new', refresh)
  }, [socket])

  if (loading) {
    return <div className="py-20 text-center text-slate-400">Loading workspace overview…</div>
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
        {error}
      </div>
    )
  }

  const { stats, maturity, projects, recentActivity } = data

  const kpis = [
    { label: 'Active Projects', value: stats.activeProjects, sub: `${stats.projects} total`, icon: FolderKanban, color: 'text-blue-400' },
    { label: 'Open Tasks', value: stats.openTasks, sub: `${stats.approachingDeadlines} due in 48h`, icon: Clock, color: 'text-cyan-400' },
    { label: 'Overdue / Blocked', value: stats.overdueTasks + stats.blockedTasks, sub: `${stats.overdueTasks} overdue · ${stats.blockedTasks} blocked`, icon: AlertTriangle, color: stats.overdueTasks + stats.blockedTasks > 0 ? 'text-rose-400' : 'text-emerald-400' },
    { label: 'Team Members', value: stats.members, sub: `${stats.teams} teams`, icon: Users, color: 'text-emerald-400' },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
            Engineering Overview
          </p>
          <h1 className="mt-1 text-3xl font-bold text-white">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track ForgePath progress, engineering maturity, deadlines, and team activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/assistant"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-medium text-blue-300 transition hover:bg-blue-500/20"
          >
            <Sparkles className="h-4 w-4" />
            Ask AI Assistant
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            View Projects
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-400">{label}</p>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <p className="mt-3 text-3xl font-bold text-white">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{sub}</p>
          </div>
        ))}
      </div>

      {/* Engineering Maturity + Projects */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Engineering Maturity</h2>
            <Badge value={maturity.maturity} />
          </div>
          <div className="flex justify-center py-4">
            <ScoreRing score={maturity.averageScore} label={maturity.maturity} size={156} />
          </div>
          <div className="mt-4 space-y-3">
            {[
              { label: 'Workflow Adherence', value: maturity.breakdown.workflow },
              { label: 'Task Delivery', value: maturity.breakdown.delivery },
              { label: 'Deadline Performance', value: maturity.breakdown.deadlines },
              { label: 'Docs & ADRs', value: maturity.breakdown.documentation },
            ].map((metric) => (
              <div key={metric.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-400">{metric.label}</span>
                  <span className="font-medium text-white">{metric.value}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all"
                    style={{ width: `${metric.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Active ForgePath Projects</h2>
            <Link to="/projects" className="text-sm font-medium text-blue-400 hover:text-blue-300">
              All projects →
            </Link>
          </div>
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
              No projects yet. Create your first project or convert an approved idea.
            </div>
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 6).map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 transition hover:border-blue-500/40 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300">
                        {project.key}
                      </span>
                      <h3 className="truncate font-semibold text-white">{project.name}</h3>
                      <Badge value={project.workflowTemplate?.category || 'CUSTOM'} />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      Current stage:{' '}
                      <span className="font-medium text-blue-400">
                        {project.currentStage?.name || 'Not configured'}
                      </span>
                      {project.team ? ` · Team: ${project.team.name}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-semibold text-white">
                        {project.engineeringScore.score}/100
                      </p>
                      <p className="text-xs text-slate-500">{project.engineeringScore.maturity}</p>
                    </div>
                    <Badge value={project.engineeringScore.maturity} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity Feed */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Engineering Activity</h2>
          <span className="text-xs text-slate-500">{recentActivity.length} latest events</span>
        </div>
        {recentActivity.length === 0 ? (
          <p className="text-sm text-slate-500">No recorded activity yet.</p>
        ) : (
          <ul className="divide-y divide-slate-800/80">
            {recentActivity.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 py-3 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-200">{entry.summary}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {entry.project ? `${entry.project.key} · ` : ''}
                    {new Date(entry.createdAt).toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default Dashboard
