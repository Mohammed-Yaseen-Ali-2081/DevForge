import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  FileText,
  Upload,
  Send,
  Plus,
  Calendar,
  Rocket,
  Sparkles,
} from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import ScoreRing from '../components/ui/ScoreRing'

const TABS = [
  { id: 'forgepath', label: 'ForgePath' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'docs', label: 'Docs & ADRs' },
  { id: 'releases', label: 'Releases' },
  { id: 'meetings', label: 'Meetings' },
  { id: 'chat', label: 'Live Chat' },
  { id: 'score', label: 'Score' },
]

function ProjectDetail() {
  const { id } = useParams()
  const { user, isLead } = useAuth()
  const { socket } = useSocket()

  const [project, setProject] = useState(null)
  const [members, setMembers] = useState([])
  const [tab, setTab] = useState('forgepath')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Modals / forms
  const [taskModal, setTaskModal] = useState(false)
  const [taskForm, setTaskForm] = useState({ title: '', description: '', priority: 'MEDIUM', assigneeId: '', stageId: '', dueDate: '' })
  const [docModal, setDocModal] = useState(false)
  const [docForm, setDocForm] = useState({ title: '', type: 'ADR', content: '' })
  const [releaseModal, setReleaseModal] = useState(false)
  const [releaseForm, setReleaseForm] = useState({ version: '', title: '', notes: '', targetDate: '' })
  const [meetingModal, setMeetingModal] = useState(false)
  const [meetingForm, setMeetingForm] = useState({ title: '', agenda: '', scheduledAt: '', durationMin: 30 })
  const [chatInput, setChatInput] = useState('')

  const loadProject = () =>
    Promise.all([api.get(`/projects/${id}`), api.get('/org/members')])
      .then(([pRes, mRes]) => {
        setProject(pRes.data.project)
        setMembers(mRes.data.members)
        setError('')
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Failed to load project'))
      })
      .finally(() => {
        setLoading(false)
      })

  useEffect(() => {
    let active = true
    Promise.all([api.get(`/projects/${id}`), api.get('/org/members')])
      .then(([pRes, mRes]) => {
        if (!active) return
        setProject(pRes.data.project)
        setMembers(mRes.data.members)
        setError('')
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load project'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (!socket || !id) return undefined
    socket.emit('project:join', id)

    const onChat = (msg) => {
      setProject((prev) => {
        if (!prev || prev.messages.some((m) => m.id === msg.id)) return prev
        return { ...prev, messages: [...prev.messages, msg] }
      })
    }
    const onRefresh = () => {
      Promise.all([api.get(`/projects/${id}`), api.get('/org/members')])
        .then(([pRes, mRes]) => {
          setProject(pRes.data.project)
          setMembers(mRes.data.members)
        })
        .catch(() => {})
    }

    socket.on('chat:message', onChat)
    socket.on('task:updated', onRefresh)
    socket.on('stage:updated', onRefresh)

    return () => {
      socket.emit('project:leave', id)
      socket.off('chat:message', onChat)
      socket.off('task:updated', onRefresh)
      socket.off('stage:updated', onRefresh)
    }
  }, [socket, id])

  async function updateStage(stageId, payload) {
    try {
      await api.patch(`/projects/${id}/stages/${stageId}`, payload)
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update stage'))
    }
  }

  async function toggleChecklist(stage, item) {
    const exists = stage.completedItems.includes(item)
    const next = exists
      ? stage.completedItems.filter((i) => i !== item)
      : [...stage.completedItems, item]
    await updateStage(stage.id, { completedItems: next })
  }

  async function createTask(e) {
    e.preventDefault()
    try {
      await api.post('/tasks', {
        ...taskForm,
        projectId: id,
        assigneeId: taskForm.assigneeId || null,
        stageId: taskForm.stageId || null,
        dueDate: taskForm.dueDate || null,
      })
      setTaskModal(false)
      setTaskForm({ title: '', description: '', priority: 'MEDIUM', assigneeId: '', stageId: '', dueDate: '' })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create task'))
    }
  }

  async function updateTaskStatus(taskId, status) {
    try {
      await api.patch(`/tasks/${taskId}`, { status })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update task'))
    }
  }

  async function createDoc(e) {
    e.preventDefault()
    try {
      await api.post(`/projects/${id}/documents`, docForm)
      setDocModal(false)
      setDocForm({ title: '', type: 'ADR', content: '' })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save document'))
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('title', file.name)
    fd.append('type', 'GENERAL')
    try {
      await api.post(`/projects/${id}/documents/upload`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'File upload failed'))
    } finally {
      e.target.value = ''
    }
  }

  async function createRelease(e) {
    e.preventDefault()
    try {
      await api.post(`/projects/${id}/releases`, {
        ...releaseForm,
        targetDate: releaseForm.targetDate || null,
      })
      setReleaseModal(false)
      setReleaseForm({ version: '', title: '', notes: '', targetDate: '' })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create release'))
    }
  }

  async function updateReleaseStatus(releaseId, status) {
    try {
      await api.patch(`/projects/${id}/releases/${releaseId}`, { status })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update release'))
    }
  }

  async function createMeeting(e) {
    e.preventDefault()
    try {
      await api.post(`/projects/${id}/meetings`, meetingForm)
      setMeetingModal(false)
      setMeetingForm({ title: '', agenda: '', scheduledAt: '', durationMin: 30 })
      await loadProject()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not schedule meeting'))
    }
  }

  async function sendChat(e) {
    e.preventDefault()
    const content = chatInput.trim()
    if (!content) return
    try {
      setChatInput('')
      const res = await api.post(`/projects/${id}/messages`, { content })
      setProject((prev) =>
        prev.messages.some((m) => m.id === res.data.message.id)
          ? prev
          : { ...prev, messages: [...prev.messages, res.data.message] },
      )
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to send message'))
    }
  }

  if (loading) {
    return <div className="py-20 text-center text-slate-400">Loading project workspace…</div>
  }

  if (!project) {
    return (
      <div className="space-y-4">
        <Link to="/projects" className="inline-flex items-center gap-2 text-sm text-blue-400">
          <ArrowLeft className="h-4 w-4" /> Back to projects
        </Link>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          {error || 'Project not found'}
        </div>
      </div>
    )
  }

  const score = project.engineeringScore
  const canCreateTask = ['ORG_OWNER', 'MANAGER', 'PROJECT_MANAGER', 'TEAM_LEAD', 'DEVELOPER'].includes(user?.role)

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          All Projects
        </Link>

        <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-blue-300">
                {project.key}
              </span>
              <h1 className="text-3xl font-bold text-white">{project.name}</h1>
              <Badge value={project.status} />
            </div>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              {project.description || 'Guided engineering project powered by DevForge.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
              <span>Workflow: {project.workflowTemplate?.name || 'Custom'}</span>
              <span>Team: {project.team?.name || 'Unassigned'}</span>
              <span>Manager: {project.manager?.name || 'Unassigned'}</span>
              {project.deadline && (
                <span>Deadline: {new Date(project.deadline).toLocaleDateString()}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-3">
            <ScoreRing score={score.score} label={score.maturity} size={76} />
            <div className="text-xs text-slate-400">
              <p className="font-semibold text-white">Engineering Score</p>
              <p className="mt-1">
                {score.counts.completedStages}/{score.counts.totalStages} stages done
              </p>
              <p>
                {score.counts.doneTasks}/{score.counts.totalTasks} tasks done
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-800 pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === t.id
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: ForgePath */}
      {tab === 'forgepath' && (
        <div className="space-y-4">
          {project.stages.map((stage) => {
            const isCompleted = stage.status === 'COMPLETED'
            const isActive = stage.status === 'IN_PROGRESS'
            return (
              <div
                key={stage.id}
                className={`rounded-2xl border p-6 transition ${
                  isActive
                    ? 'border-blue-500/40 bg-blue-500/[0.06]'
                    : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex gap-4">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isCompleted ? <Check className="h-5 w-5" /> : String(stage.order).padStart(2, '0')}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-white">{stage.name}</h3>
                        <Badge value={stage.status} />
                      </div>
                      <p className="mt-1 text-sm text-slate-400">{stage.description}</p>
                    </div>
                  </div>

                  {isLead && (
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => updateStage(stage.id, { status: 'COMPLETED' })}
                          className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
                        >
                          Mark Complete
                        </button>
                      )}
                      {stage.status !== 'IN_PROGRESS' && (
                        <button
                          type="button"
                          onClick={() => updateStage(stage.id, { status: 'IN_PROGRESS' })}
                          className="rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-600/30"
                        >
                          Set Active
                        </button>
                      )}
                      {stage.status !== 'BLOCKED' && !isCompleted && (
                        <button
                          type="button"
                          onClick={() => updateStage(stage.id, { status: 'BLOCKED' })}
                          className="rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-600/30"
                        >
                          Flag Blocked
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-500/20 bg-slate-950/60 p-3.5 text-xs">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                  <div>
                    <p className="font-semibold text-blue-400">ForgePath Guidance</p>
                    <p className="mt-0.5 text-slate-300">{stage.guidance}</p>
                  </div>
                </div>

                {stage.checklist.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {stage.checklist.map((item) => {
                      const checked = stage.completedItems.includes(item)
                      return (
                        <label
                          key={item}
                          className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                            checked
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-slate-800 bg-slate-950/50 text-slate-300'
                          } ${isLead ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!isLead}
                            onChange={() => toggleChecklist(stage, item)}
                            className="accent-emerald-500"
                          />
                          <span>{item}</span>
                        </label>
                      )
                    })}
                  </div>
                )}

                {stage.notes && (
                  <p className="mt-3 text-xs text-slate-400">Notes: {stage.notes}</p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* TAB: Tasks */}
      {tab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            {canCreateTask && (
              <button
                type="button"
                onClick={() => setTaskModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-4 w-4" />
                Add Task
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {project.tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      No tasks yet.
                    </td>
                  </tr>
                ) : (
                  project.tasks.map((task) => {
                    const isOverdue =
                      task.status !== 'DONE' &&
                      task.dueDate &&
                      new Date(task.dueDate) < new Date()
                    const canEditStatus =
                      canCreateTask || task.assigneeId === user?.id

                    return (
                      <tr key={task.id} className="hover:bg-slate-950/50">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-white">{task.title}</p>
                          {task.blockerNote && (
                            <p className="mt-0.5 text-xs text-rose-400">
                              Blocker: {task.blockerNote}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-400">
                          {task.stage?.name || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-300">
                          {task.assignee?.name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge value={task.priority} />
                        </td>
                        <td className={`px-4 py-3.5 text-xs ${isOverdue ? 'font-semibold text-rose-400' : 'text-slate-400'}`}>
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
                          {isOverdue && ' (Overdue)'}
                        </td>
                        <td className="px-4 py-3.5">
                          {canEditStatus ? (
                            <select
                              value={task.status}
                              onChange={(e) => updateTaskStatus(task.id, e.target.value)}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white outline-none focus:border-blue-500"
                            >
                              {['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'DONE'].map((st) => (
                                <option key={st} value={st}>
                                  {st.replace('_', ' ')}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge value={task.status} />
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Docs & ADRs */}
      {tab === 'docs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800">
              <Upload className="h-4 w-4" />
              Upload File
              <input type="file" onChange={handleFileUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setDocModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              Add Doc / ADR
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {project.documents.length === 0 ? (
              <div className="col-span-2 rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">
                No requirements or ADRs recorded yet.
              </div>
            ) : (
              project.documents.map((doc) => (
                <div key={doc.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-blue-400" />
                      <h3 className="font-semibold text-white">{doc.title}</h3>
                    </div>
                    <Badge value={doc.type} />
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                    {doc.content}
                  </p>
                  <p className="mt-4 text-xs text-slate-500">
                    By {doc.author?.name || 'Member'} · {new Date(doc.createdAt).toLocaleDateString()}
                    {doc.fileName ? ` · File: ${doc.fileName}` : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Releases */}
      {tab === 'releases' && (
        <div className="space-y-4">
          {isLead && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReleaseModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
              >
                <Rocket className="h-4 w-4" />
                Plan Release
              </button>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {project.releases.length === 0 ? (
              <div className="col-span-2 rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">
                No releases planned yet.
              </div>
            ) : (
              project.releases.map((rel) => (
                <div key={rel.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-blue-400">{rel.version}</span>
                    <Badge value={rel.status} />
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-white">{rel.title}</h3>
                  <p className="mt-2 text-sm text-slate-400">{rel.notes}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-500">
                    <span>
                      {rel.targetDate ? `Target: ${new Date(rel.targetDate).toLocaleDateString()}` : 'TBD'}
                    </span>
                    {isLead && rel.status !== 'RELEASED' && (
                      <button
                        type="button"
                        onClick={() => updateReleaseStatus(rel.id, 'RELEASED')}
                        className="rounded-lg bg-emerald-600/20 px-3 py-1 font-medium text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Mark Released
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Meetings */}
      {tab === 'meetings' && (
        <div className="space-y-4">
          {canCreateTask && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMeetingModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
              >
                <Calendar className="h-4 w-4" />
                Schedule Meeting
              </button>
            </div>
          )}
          <div className="space-y-3">
            {project.meetings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">
                No sprint meetings scheduled yet.
              </div>
            ) : (
              project.meetings.map((meet) => (
                <div key={meet.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{meet.title}</h3>
                    <span className="text-xs text-blue-400">
                      {new Date(meet.scheduledAt).toLocaleString()} · {meet.durationMin} min
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">Agenda: {meet.agenda}</p>
                  {meet.notes && (
                    <p className="mt-2 rounded-lg bg-slate-950/70 p-3 text-xs text-slate-400">
                      Notes: {meet.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Live Chat */}
      {tab === 'chat' && (
        <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {project.messages.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Start a real-time discussion with your team.
              </p>
            ) : (
              project.messages.map((msg) => {
                const mine = msg.senderId === user?.id
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="mb-1 text-[11px] text-slate-500">
                      {msg.sender?.name} · {new Date(msg.createdAt).toLocaleTimeString()}
                    </span>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                        mine
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-800 bg-slate-950 text-slate-200'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                )
              })
            )}
          </div>
          <form onSubmit={sendChat} className="flex gap-3 border-t border-slate-800 bg-slate-950/70 p-4">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Send a message to the project channel…"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      )}

      {/* TAB: Engineering Score */}
      {tab === 'score' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
            <ScoreRing score={score.score} label={score.maturity} size={170} />
            <p className="mt-4 text-sm font-medium text-white">Project Maturity: {score.maturity}</p>
          </div>
          <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
            <h3 className="text-lg font-semibold text-white">Score Breakdown</h3>
            {[
              { label: 'Workflow Adherence (35%)', value: score.breakdown.workflow },
              { label: 'Task Delivery (25%)', value: score.breakdown.delivery },
              { label: 'Deadline Adherence (20%)', value: score.breakdown.deadlines },
              { label: 'Docs & ADRs Coverage (20%)', value: score.breakdown.documentation },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-slate-300">{row.label}</span>
                  <span className="font-semibold text-white">{row.value}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-blue-500" style={{ width: `${row.value}%` }} />
                </div>
              </div>
            ))}
            <div className="border-t border-slate-800 pt-4">
              <h4 className="mb-2 text-sm font-semibold text-white">Recommendations</h4>
              <ul className="space-y-1.5 text-sm text-slate-400">
                {score.recommendations.map((rec, i) => (
                  <li key={i}>• {rec}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={taskModal} title="Add Task" onClose={() => setTaskModal(false)}>
        <form onSubmit={createTask} className="space-y-4">
          <input
            required
            placeholder="Task title"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
          />
          <textarea
            rows={2}
            placeholder="Description"
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={taskForm.stageId}
              onChange={(e) => setTaskForm({ ...taskForm, stageId: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="">No stage</option>
              {project.stages.map((s) => (
                <option key={s.id} value={s.id}>{s.order}. {s.name}</option>
              ))}
            </select>
            <select
              value={taskForm.assigneeId}
              onChange={(e) => setTaskForm({ ...taskForm, assigneeId: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <select
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTaskModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Create Task</button>
          </div>
        </form>
      </Modal>

      <Modal open={docModal} title="Add Engineering Document / ADR" onClose={() => setDocModal(false)}>
        <form onSubmit={createDoc} className="space-y-4">
          <input
            required
            placeholder="Title (e.g. ADR-002: Caching Layer)"
            value={docForm.title}
            onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
          <select
            value={docForm.type}
            onChange={(e) => setDocForm({ ...docForm, type: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          >
            {['REQUIREMENT', 'ARCHITECTURE', 'ADR', 'GUIDE', 'MEETING_NOTE', 'GENERAL'].map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          <textarea
            required
            rows={5}
            placeholder="Document content, decision rationale, or specification…"
            value={docForm.content}
            onChange={(e) => setDocForm({ ...docForm, content: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDocModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Save</button>
          </div>
        </form>
      </Modal>

      <Modal open={releaseModal} title="Plan Release" onClose={() => setReleaseModal(false)}>
        <form onSubmit={createRelease} className="space-y-4">
          <input required placeholder="Version (e.g. v1.0.0)" value={releaseForm.version} onChange={(e) => setReleaseForm({ ...releaseForm, version: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <input required placeholder="Release title" value={releaseForm.title} onChange={(e) => setReleaseForm({ ...releaseForm, title: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <textarea required rows={3} placeholder="Changelog / release notes" value={releaseForm.notes} onChange={(e) => setReleaseForm({ ...releaseForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <input type="date" value={releaseForm.targetDate} onChange={(e) => setReleaseForm({ ...releaseForm, targetDate: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReleaseModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Create Release</button>
          </div>
        </form>
      </Modal>

      <Modal open={meetingModal} title="Schedule Sprint Meeting" onClose={() => setMeetingModal(false)}>
        <form onSubmit={createMeeting} className="space-y-4">
          <input required placeholder="Meeting title" value={meetingForm.title} onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <textarea required rows={3} placeholder="Agenda" value={meetingForm.agenda} onChange={(e) => setMeetingForm({ ...meetingForm, agenda: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input required type="datetime-local" value={meetingForm.scheduledAt} onChange={(e) => setMeetingForm({ ...meetingForm, scheduledAt: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="number" min={10} max={240} value={meetingForm.durationMin} onChange={(e) => setMeetingForm({ ...meetingForm, durationMin: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMeetingModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Schedule</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default ProjectDetail
