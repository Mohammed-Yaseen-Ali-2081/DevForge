import { useEffect, useState } from 'react'
import { Plus, Trash2, ShieldCheck } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'

const EMPTY_STAGE = { name: '', description: '', guidance: '', checklistText: '', requiresGate: false }

function Workflows() {
  const { isProjectAdmin } = useAuth()
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [stages, setStages] = useState([
    { name: 'Discovery', description: 'Validate user problem', guidance: 'Interview stakeholders', checklistText: 'Problem brief\nScope doc', requiresGate: false },
    { name: 'Build', description: 'Implement features', guidance: 'Use small PRs', checklistText: 'Code complete\nUnit tests', requiresGate: false },
    { name: 'Release', description: 'Ship safely', guidance: 'Run smoke tests', checklistText: 'Changelog\nDeploy verified', requiresGate: true },
  ])
  const [saving, setSaving] = useState(false)

  async function loadTemplates() {
    try {
      const res = await api.get('/workflows')
      setTemplates(res.data.templates)
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load ForgePath templates'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api
      .get('/workflows')
      .then((res) => {
        if (active) setTemplates(res.data.templates)
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load ForgePath templates'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function updateStage(index, field, value) {
    setStages((prev) => prev.map((s, idx) => (idx === index ? { ...s, [field]: value } : s)))
  }

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/workflows', {
        name: name.trim(),
        category: 'CUSTOM',
        description: description.trim() || undefined,
        stages: stages.map((s) => ({
          name: s.name.trim(),
          description: s.description.trim(),
          guidance: s.guidance.trim(),
          checklist: s.checklistText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          requiresGate: s.requiresGate,
        })),
      })
      setModalOpen(false)
      setName('')
      setDescription('')
      await loadTemplates()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create workflow template'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    try {
      await api.delete(`/workflows/${id}`)
      await loadTemplates()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete template'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">ForgePath Workflows</h1>
          <p className="mt-1 text-sm text-slate-400">
            Predefined Student, Startup, and Enterprise templates plus custom organization workflows.
          </p>
        </div>
        {isProjectAdmin ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Custom Template
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            Editing restricted to Managers / Owners
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">Loading templates…</div>
      ) : (
        <div className="space-y-6">
          {templates.map((tpl) => (
            <div key={tpl.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold text-white">{tpl.name}</h2>
                    <Badge value={tpl.category} />
                    {tpl.isSystem && (
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-400">
                        System Template
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-400">{tpl.description}</p>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span>{tpl._count?.projects || 0} project(s)</span>
                  {!tpl.isSystem && isProjectAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(tpl.id)}
                      className="rounded-lg border border-rose-500/20 p-2 text-rose-400 hover:bg-rose-500/10"
                      aria-label={`Delete ${tpl.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {tpl.stages.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-xs"
                  >
                    <span className="font-semibold text-blue-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium text-white">{stage.name}</span>
                    {stage.requiresGate && (
                      <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-400">
                        Gate
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Create Custom ForgePath Template"
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-300">Template name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Research Spike Flow"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-300">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="When should teams use this?"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-300">Stages ({stages.length})</p>
              <button
                type="button"
                onClick={() => setStages((prev) => [...prev, { ...EMPTY_STAGE }])}
                className="text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                + Add stage
              </button>
            </div>
            {stages.map((stage, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-400">Stage {idx + 1}</span>
                  {stages.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setStages((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Stage name"
                    value={stage.name}
                    onChange={(e) => updateStage(idx, 'name', e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                  />
                  <input
                    required
                    placeholder="Short description"
                    value={stage.description}
                    onChange={(e) => updateStage(idx, 'description', e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <input
                  required
                  placeholder="Process guidance prompt for teams"
                  value={stage.guidance}
                  onChange={(e) => updateStage(idx, 'guidance', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                />
                <textarea
                  rows={2}
                  placeholder="Checklist items (one per line)"
                  value={stage.checklistText}
                  onChange={(e) => updateStage(idx, 'checklistText', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Create Template'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Workflows
