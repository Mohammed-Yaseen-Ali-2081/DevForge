import { useEffect, useState } from 'react'
import { Users, UserPlus, Plus } from 'lucide-react'
import { api, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'

const ROLE_OPTIONS = ['ORG_OWNER', 'MANAGER', 'PROJECT_MANAGER', 'TEAM_LEAD', 'DEVELOPER', 'INTERN', 'STUDENT']

function Teams() {
  const { isManagement, isProjectAdmin } = useAuth()
  const [teams, setTeams] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [teamModal, setTeamModal] = useState(false)
  const [memberModal, setMemberModal] = useState(false)
  const [teamForm, setTeamForm] = useState({ name: '', description: '', leadId: '' })
  const [memberForm, setMemberForm] = useState({ name: '', email: '', password: '', role: 'DEVELOPER', title: '' })

  async function loadAll() {
    try {
      const [tRes, mRes] = await Promise.all([api.get('/org/teams'), api.get('/org/members')])
      setTeams(tRes.data.teams)
      setMembers(mRes.data.members)
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load teams and members'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([api.get('/org/teams'), api.get('/org/members')])
      .then(([tRes, mRes]) => {
        if (!active) return
        setTeams(tRes.data.teams)
        setMembers(mRes.data.members)
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load teams and members'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function createTeam(e) {
    e.preventDefault()
    try {
      await api.post('/org/teams', {
        name: teamForm.name.trim(),
        description: teamForm.description.trim() || undefined,
        leadId: teamForm.leadId || null,
      })
      setTeamModal(false)
      setTeamForm({ name: '', description: '', leadId: '' })
      await loadAll()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create team'))
    }
  }

  async function addMember(e) {
    e.preventDefault()
    try {
      await api.post('/org/members', memberForm)
      setMemberModal(false)
      setMemberForm({ name: '', email: '', password: '', role: 'DEVELOPER', title: '' })
      await loadAll()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not add member'))
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Teams & Organization</h1>
          <p className="mt-1 text-sm text-slate-400">
            Form engineering teams, appoint team leads, and manage RBAC roles.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {isProjectAdmin && (
            <button
              type="button"
              onClick={() => setTeamModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              New Team
            </button>
          )}
          {isManagement && (
            <button
              type="button"
              onClick={() => setMemberModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <UserPlus className="h-4 w-4" />
              Add Member
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">Loading organization…</div>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Teams ({teams.length})</h2>
            <div className="grid gap-5 md:grid-cols-2">
              {teams.map((team) => (
                <div key={team.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-blue-400" />
                      <h3 className="text-lg font-semibold text-white">{team.name}</h3>
                    </div>
                    <span className="text-xs text-slate-400">{team._count?.projects || 0} project(s)</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-400">{team.description || 'Engineering team'}</p>
                  <p className="mt-3 text-xs text-slate-300">
                    Team Lead: <span className="font-semibold text-blue-300">{team.lead?.name || 'Unassigned'}</span>
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {team.members.map((m) => (
                      <span
                        key={m.id}
                        className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300"
                      >
                        {m.user.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Members ({members.length})</h2>
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td className="px-5 py-3.5 font-medium text-white">{member.name}</td>
                      <td className="px-4 py-3.5 text-slate-400">{member.email}</td>
                      <td className="px-4 py-3.5 text-slate-300">{member.title || '—'}</td>
                      <td className="px-4 py-3.5"><Badge label={member.role} value="STARTUP" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Modal open={teamModal} title="Create Team" onClose={() => setTeamModal(false)}>
        <form onSubmit={createTeam} className="space-y-4">
          <input required placeholder="Team name" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <textarea rows={2} placeholder="Description" value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <select value={teamForm.leadId} onChange={(e) => setTeamForm({ ...teamForm, leadId: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white">
            <option value="">Select team lead</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTeamModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Create Team</button>
          </div>
        </form>
      </Modal>

      <Modal open={memberModal} title="Add Organization Member" onClose={() => setMemberModal(false)}>
        <form onSubmit={addMember} className="space-y-4">
          <input required placeholder="Full name" value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <input required type="email" placeholder="Email" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <input required minLength={6} type="password" placeholder="Temporary password" value={memberForm.password} onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <input placeholder="Title (e.g. Backend Engineer)" value={memberForm.title} onChange={(e) => setMemberForm({ ...memberForm, title: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white" />
          <select value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white">
            {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMemberModal(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Add Member</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Teams
