import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lightbulb, Plus, Rocket } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'

function Ideas() {
  const { isProjectAdmin } = useAuth()
  const [ideas, setIdeas] = useState([])
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitOpen, setSubmitOpen] = useState(false)
  const [form, setForm] = useState({ title: '', problemStatement: '', proposedSolution: '' })
  const [saving, setSaving] = useState(false)

  async function loadData() {
    try {
      const [iRes, wRes] = await Promise.all([api.get('/ideas'), api.get('/workflows')])
      setIdeas(iRes.data.ideas)
      setTemplates(wRes.data.templates)
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load ideas'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([api.get('/ideas'), api.get('/workflows')])
      .then(([iRes, wRes]) => {
        if (!active) return
        setIdeas(iRes.data.ideas)
        setTemplates(wRes.data.templates)
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load ideas'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/ideas', form)
      setSubmitOpen(false)
      setForm({ title: '', problemStatement: '', proposedSolution: '' })
      await loadData()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not submit idea'))
    } finally {
      setSaving(false)
    }
  }

  async function handleReview(id, status) {
    try {
      await api.patch(`/ideas/${id}/review`, {
        status,
        reviewNote: status === 'APPROVED' ? 'Approved via DevForge Ideas pipeline.' : 'Reviewed.',
      })
      await loadData()
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to review idea'))
    }
  }

  async function handleConvert(id) {
    try {
      await api.post(`/ideas/${id}/convert`, {
        workflowTemplateId: templates.find((t) => t.category === 'STARTUP')?.id || templates[0]?.id,
      })
      await loadData()
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to convert idea'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Ideas Pipeline</h1>
          <p className="mt-1 text-sm text-slate-400">
            Submit → Review → Approve → Convert approved ideas directly into ForgePath projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSubmitOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Submit Idea
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">Loading ideas…</div>
      ) : ideas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 p-12 text-center text-slate-400">
          No ideas submitted yet. Share the first concept!
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {ideas.map((idea) => (
            <div key={idea.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-amber-400" />
                  <h2 className="text-lg font-semibold text-white">{idea.title}</h2>
                </div>
                <Badge value={idea.status} />
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Problem Statement
                  </p>
                  <p className="mt-1 text-slate-300">{idea.problemStatement}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Proposed Solution
                  </p>
                  <p className="mt-1 text-slate-300">{idea.proposedSolution}</p>
                </div>
                {idea.reviewNote && (
                  <p className="rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
                    Review note: {idea.reviewNote}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                <span className="text-xs text-slate-500">
                  Submitted by {idea.author?.name}
                </span>

                <div className="flex flex-wrap gap-2">
                  {idea.convertedProject && (
                    <Link
                      to={`/projects/${idea.convertedProject.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/25"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      Open {idea.convertedProject.key}
                    </Link>
                  )}
                  {isProjectAdmin && ['SUBMITTED', 'UNDER_REVIEW'].includes(idea.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReview(idea.id, 'APPROVED')}
                        className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(idea.id, 'REJECTED')}
                        className="rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-600/30"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {isProjectAdmin && idea.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => handleConvert(idea.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      Convert to Project
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={submitOpen} title="Submit Engineering Idea" onClose={() => setSubmitOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Title</label>
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Automated PR Risk Analyzer"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Problem statement
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={form.problemStatement}
              onChange={(e) => setForm({ ...form, problemStatement: e.target.value })}
              placeholder="What engineering pain point does this solve?"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Proposed solution
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={form.proposedSolution}
              onChange={(e) => setForm({ ...form, proposedSolution: e.target.value })}
              placeholder="Outline how the team should approach it"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSubmitOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {saving ? 'Submitting…' : 'Submit Idea'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Ideas
