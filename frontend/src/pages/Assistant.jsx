import { useEffect, useState } from 'react'
import { Sparkles, Send, BookOpen } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import Badge from '../components/ui/Badge'

const SUGGESTED = [
  'What is currently blocking progress?',
  'Which tasks are overdue?',
  'What architectural decisions were made?',
  'What is the current status of our projects and ForgePath stages?',
]

function Assistant() {
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am DevForge AI. Ask me about project status, blocked tasks, overdue deadlines, ForgePath stages, requirements, or ADRs stored in your workspace.',
      sources: [],
      mode: 'ready',
    },
  ])

  useEffect(() => {
    api
      .get('/projects')
      .then((res) => setProjects(res.data.projects))
      .catch(() => {})
  }, [])

  async function ask(question) {
    const trimmed = question.trim()
    if (!trimmed || loading) return

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setQuery('')
    setLoading(true)

    try {
      const res = await api.post('/assistant/query', {
        query: trimmed,
        projectId: projectId || null,
      })
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.answer,
          sources: res.data.sources || [],
          mode: res.data.mode,
          intent: res.data.intent,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: extractErrorMessage(err, 'Unable to query DevForge AI right now.'),
          sources: [],
          mode: 'error',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[540px] flex-col gap-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-blue-400" />
            <h1 className="text-3xl font-bold text-white">DevForge AI Assistant</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Retrieval-Augmented Generation grounded in your authorized workspace knowledge.
          </p>
        </div>
        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          aria-label="Scope AI assistant to project"
          className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white outline-none focus:border-blue-500"
        >
          <option value="">All Workspace Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-3xl rounded-2xl px-5 py-4 text-sm leading-6 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-800 bg-slate-950 text-slate-200'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 border-t border-slate-800 pt-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                      <BookOpen className="h-3.5 w-3.5" />
                      Retrieved Sources ({msg.sources.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {msg.sources.map((src) => (
                        <span
                          key={src.id}
                          className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300"
                        >
                          [{src.category}] {src.title}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {msg.mode && msg.role === 'assistant' && msg.mode !== 'ready' && (
                  <div className="mt-3">
                    <Badge label={msg.mode} value="DEFINED" />
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-sm text-slate-400">Retrieving workspace context and synthesizing answer…</div>
          )}
        </div>

        <div className="border-t border-slate-800 bg-slate-950/70 p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            {SUGGESTED.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => ask(prompt)}
                className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300 transition hover:border-blue-500/40 hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              ask(query)
            }}
            className="flex gap-3"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about blockers, deadlines, ADRs, or ForgePath progress…"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default Assistant
