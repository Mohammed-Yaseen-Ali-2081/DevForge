import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Calendar, ArrowRight } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'

function Projects() {
  const { isProjectAdmin } = useAuth()
  const [projects, setProjects] = useState([])
  const [teams, setTeams] = useState([])
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    description: '',
    teamId: '',
    workflowTemplateId: '',
    deadline: '',
  })
  const [saving, setSaving] = useState(false)

  async function loadAll() {
    try {
      const [pRes, tRes, wRes] = await Promise.all([
        api.get('/projects'),
        api.get('/org/teams'),
        api.get('/workflows'),
      ])
      setProjects(pRes.data.projects)
      setTeams(tRes.data.teams)
      setTemplates(wRes.data.templates)
      setForm((prev) => ({
        ...prev,
        workflowTemplateId: prev.workflowTemplateId || wRes.data.templates[0]?.id || '',
      }))
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load projects'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([api.get('/projects'), api.get('/org/teams'), api.get('/workflows')])
      .then(([pRes, tRes, wRes]) => {
        if (!active) return
        setProjects(pRes.data.projects)
        setTeams(tRes.data.teams)
        setTemplates(wRes.data.templates)
        setForm((prev) => ({
          ...prev,
          workflowTemplateId: prev.workflowTemplateId || wRes.data.templates[0]?.id || '',
        }))
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load projects'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/projects', {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        teamId: form.teamId || null,
        workflowTemplateId: form.workflowTemplateId || null,
        deadline: form.deadline || null,
      })
      setModalOpen(false)
      setForm({ name: '', description: '', teamId: '', workflowTemplateId: templates[0]?.id || '', deadline: '' })
      await loadAll()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create project'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Projects</h1>
          <p className="mt-1 text-sm text-slate-400">
            Every project runs on a configurable ForgePath workflow with live scoring.
          </p>
        </div>
        {isProjectAdmin && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">Loading projects…</div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 p-12 text-center text-slate-400">
          No projects found yet.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const completedStages = project.stages.filter((s) => s.status === 'COMPLETED').length
            const pct = project.stages.length
              ? Math.round((completedStages / project.stages.length) * 100)
              : 0

            return (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="group flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-6 transition hover:border-blue-500/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-blue-300">
                    {project.key}
                  </span>
                  <Badge value={project.workflowTemplate?.category || 'CUSTOM'} />
                </div>

                <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-blue-300">
                  {project.name}
                </h2>
                <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                  {project.description || 'Guided engineering project on DevForge.'}
                </p>

                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-400">
                      ForgePath: {completedStages}/{project.stages.length} stages
                    </span>
                    <span className="font-medium text-white">{pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs text-slate-400 mt-5">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {project.deadline
                      ? new Date(project.deadline).toLocaleDateString()
                      : 'No deadline'}
                  </span>
                  <span className="flex items-center gap-1 font-medium text-white">
                    Score {project.engineeringScore.score}
                    <ArrowRight className="h-3.5 w-3.5 text-blue-400" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} title="Create New Project" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Project name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Mobile Banking App"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief overview of goals and scope"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">
                ForgePath template
              </label>
              <select
                value={form.workflowTemplateId}
                onChange={(e) => setForm({ ...form, workflowTemplateId: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              >
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.stages.length} stages)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">Team</label>
              <select
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              >
                <option value="">Unassigned</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Target deadline</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Projects
