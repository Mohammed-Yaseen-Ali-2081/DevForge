import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Clock, ShieldAlert } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import Badge from '../components/ui/Badge'

function AlertSection({ title, icon: Icon, iconColor, items, emptyText, renderMeta }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <Icon className={`h-5 w-5 ${iconColor}`} />
        <h2 className="text-lg font-semibold text-white">
          {title} ({items.length})
        </h2>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/projects/${item.project?.id || item.id}`}
              className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 transition hover:border-blue-500/40 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-medium text-white">{item.title || item.name}</p>
                <p className="mt-1 text-xs text-slate-400">{renderMeta(item)}</p>
              </div>
              <Badge value={item.status || 'CRITICAL'} />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function Alerts() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/dashboard/alerts')
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load alerts')))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="py-16 text-center text-slate-400">Checking deadlines and blockers…</div>
  if (error) return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">{error}</div>

  const { alerts, totalCount } = data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Deadline Alerts & Blockers</h1>
        <p className="mt-1 text-sm text-slate-400">
          {totalCount} active engineering alert(s) across your workspace.
        </p>
      </div>

      <AlertSection
        title="Overdue Tasks"
        icon={AlertTriangle}
        iconColor="text-rose-400"
        items={alerts.overdueTasks}
        emptyText="No overdue tasks — great deadline adherence!"
        renderMeta={(t) =>
          `${t.project?.key} · Due ${new Date(t.dueDate).toLocaleDateString()} · ${t.assignee?.name || 'Unassigned'}`
        }
      />

      <AlertSection
        title="Blocked Tasks"
        icon={ShieldAlert}
        iconColor="text-amber-400"
        items={alerts.blockedTasks}
        emptyText="No blocked tasks right now."
        renderMeta={(t) =>
          `${t.project?.key} · ${t.blockerNote || 'Blocker needs attention'}`
        }
      />

      <AlertSection
        title="Blocked ForgePath Stages"
        icon={ShieldAlert}
        iconColor="text-rose-400"
        items={alerts.blockedStages}
        emptyText="All active ForgePath stages are moving forward."
        renderMeta={(s) => `${s.project?.key} · ${s.project?.name}`}
      />

      <AlertSection
        title="Tasks Due Within 72 Hours"
        icon={Clock}
        iconColor="text-cyan-400"
        items={alerts.approachingTasks}
        emptyText="No tasks due in the next 72 hours."
        renderMeta={(t) =>
          `${t.project?.key} · Due ${new Date(t.dueDate).toLocaleDateString()} · ${t.assignee?.name || 'Unassigned'}`
        }
      />
    </div>
  )
}

export default Alerts
