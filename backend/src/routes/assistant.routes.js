const express = require('express')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate } = require('../middleware/auth')
const { calculateProjectScore, calculateOrgMaturity } = require('../services/scoring')
const { queryAiService } = require('../services/aiClient')

const router = express.Router()
router.use(authenticate)

const querySchema = z.object({
  query: z.string().trim().min(2).max(1500),
  projectId: z.string().optional().nullable(),
})

router.post('/query', async (req, res, next) => {
  try {
    const data = querySchema.parse(req.body)
    const orgId = req.user.organizationId
    const now = new Date()

    const projectFilter = {
      organizationId: orgId,
      ...(data.projectId ? { id: data.projectId } : {}),
    }

    const projects = await prisma.project.findMany({
      where: projectFilter,
      include: {
        team: { select: { name: true } },
        manager: { select: { name: true } },
        stages: { orderBy: { order: 'asc' } },
        tasks: {
          include: { assignee: { select: { name: true, role: true } } },
        },
        documents: true,
        releases: true,
        meetings: { orderBy: { scheduledAt: 'desc' }, take: 5 },
      },
    })

    if (data.projectId && projects.length === 0) {
      return res.status(404).json({ error: 'Project not found in your organization' })
    }

    const ideas = await prisma.idea.findMany({
      where: { organizationId: orgId },
      take: 15,
      orderBy: { createdAt: 'desc' },
    })

    const knowledgeDocs = []
    const projectScores = []
    let openTasks = 0
    let overdueTasks = 0
    let blockedItems = 0

    for (const p of projects) {
      const score = calculateProjectScore(p, now)
      projectScores.push(score)

      const stageSummary = p.stages
        .map((s) => `${s.order}. ${s.name} [${s.status}]${s.notes ? ` — ${s.notes}` : ''}`)
        .join('; ')

      blockedItems += p.stages.filter((s) => s.status === 'BLOCKED').length

      knowledgeDocs.push({
        id: `project-${p.id}`,
        title: `Project Status: ${p.name} (${p.key})`,
        category: 'PROJECT',
        project_id: p.id,
        project_name: p.name,
        content: `Status: ${p.status}. Manager: ${p.manager?.name || 'Unassigned'}. Team: ${p.team?.name || 'Unassigned'}. Engineering Score: ${score.score}/100 (${score.maturity}). ForgePath stages: ${stageSummary}. Description: ${p.description || 'N/A'}`,
      })

      for (const t of p.tasks) {
        const isOverdue = t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < now
        if (t.status !== 'DONE') openTasks++
        if (isOverdue) overdueTasks++
        if (t.status === 'BLOCKED') blockedItems++

        knowledgeDocs.push({
          id: `task-${t.id}`,
          title: `Task: ${t.title}`,
          category: t.status === 'BLOCKED' ? 'BLOCKED_TASK' : isOverdue ? 'OVERDUE_TASK' : 'TASK',
          project_id: p.id,
          project_name: p.name,
          content: `Project: ${p.name}. Status: ${t.status}. Priority: ${t.priority}. Assignee: ${t.assignee?.name || 'Unassigned'}. Due: ${t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : 'No deadline'}${isOverdue ? ' (OVERDUE)' : ''}. ${t.blockerNote ? `Blocker: ${t.blockerNote}. ` : ''}Details: ${t.description || ''}`,
        })
      }

      for (const d of p.documents) {
        knowledgeDocs.push({
          id: `doc-${d.id}`,
          title: d.title,
          category: d.type,
          project_id: p.id,
          project_name: p.name,
          content: d.content.slice(0, 3000),
        })
      }

      for (const r of p.releases) {
        knowledgeDocs.push({
          id: `rel-${r.id}`,
          title: `Release ${r.version}: ${r.title}`,
          category: 'RELEASE',
          project_id: p.id,
          project_name: p.name,
          content: `Status: ${r.status}. Target date: ${r.targetDate ? new Date(r.targetDate).toISOString().slice(0, 10) : 'TBD'}. Notes: ${r.notes}`,
        })
      }

      for (const m of p.meetings) {
        knowledgeDocs.push({
          id: `meet-${m.id}`,
          title: `Meeting: ${m.title}`,
          category: 'MEETING',
          project_id: p.id,
          project_name: p.name,
          content: `Scheduled: ${new Date(m.scheduledAt).toISOString().slice(0, 16)}. Agenda: ${m.agenda}. Notes: ${m.notes || 'None yet.'}`,
        })
      }
    }

    if (!data.projectId) {
      for (const idea of ideas) {
        knowledgeDocs.push({
          id: `idea-${idea.id}`,
          title: `Idea: ${idea.title}`,
          category: 'IDEA',
          project_id: null,
          project_name: null,
          content: `Status: ${idea.status}. Problem: ${idea.problemStatement}. Proposed solution: ${idea.proposedSolution}`,
        })
      }
    }

    const maturity = calculateOrgMaturity(projectScores)
    const result = await queryAiService({
      query: data.query,
      organizationId: orgId,
      projectId: data.projectId || null,
      knowledgeDocs,
      summaryStats: {
        projects: projects.length,
        open_tasks: openTasks,
        overdue_tasks: overdueTasks,
        blocked_items: blockedItems,
        avg_score: maturity.averageScore,
        maturity: maturity.maturity,
      },
    })

    return res.json(result)
  } catch (err) {
    return next(err)
  }
})

module.exports = router
