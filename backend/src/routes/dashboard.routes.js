const express = require('express')
const prisma = require('../config/prisma')
const { authenticate } = require('../middleware/auth')
const { calculateProjectScore, calculateOrgMaturity } = require('../services/scoring')

const router = express.Router()
router.use(authenticate)

router.get('/summary', async (req, res, next) => {
  try {
    const orgId = req.user.organizationId
    const now = new Date()
    const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000)

    const [projects, membersCount, teamsCount, ideasCount, recentActivity] = await Promise.all([
      prisma.project.findMany({
        where: { organizationId: orgId },
        include: {
          team: { select: { id: true, name: true } },
          workflowTemplate: { select: { id: true, name: true, category: true } },
          stages: { orderBy: { order: 'asc' } },
          tasks: {
            select: {
              id: true,
              title: true,
              status: true,
              priority: true,
              dueDate: true,
              completedAt: true,
            },
          },
          documents: { select: { id: true, type: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.user.count({ where: { organizationId: orgId } }),
      prisma.team.count({ where: { organizationId: orgId } }),
      prisma.idea.count({ where: { organizationId: orgId, status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
      prisma.activityLog.findMany({
        where: { organizationId: orgId },
        include: {
          actor: { select: { id: true, name: true, role: true } },
          project: { select: { id: true, name: true, key: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ])

    const projectSummaries = projects.map((project) => {
      const score = calculateProjectScore(project, now)
      const currentStage =
        project.stages.find((s) => s.status === 'IN_PROGRESS') ||
        project.stages.find((s) => s.status === 'BLOCKED') ||
        project.stages[project.stages.length - 1] ||
        null

      return {
        id: project.id,
        name: project.name,
        key: project.key,
        status: project.status,
        deadline: project.deadline,
        team: project.team,
        workflowTemplate: project.workflowTemplate,
        currentStage,
        engineeringScore: score,
      }
    })

    const allTasks = projects.flatMap((p) =>
      p.tasks.map((t) => ({ ...t, projectId: p.id, projectName: p.name, projectKey: p.key })),
    )
    const openTasks = allTasks.filter((t) => t.status !== 'DONE')
    const overdueTasks = openTasks.filter((t) => t.dueDate && new Date(t.dueDate) < now)
    const upcomingTasks = openTasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) >= now && new Date(t.dueDate) <= in48Hours,
    )
    const blockedTasks = openTasks.filter((t) => t.status === 'BLOCKED')

    const maturity = calculateOrgMaturity(projectSummaries.map((p) => p.engineeringScore))

    return res.json({
      stats: {
        projects: projects.length,
        activeProjects: projects.filter((p) => p.status === 'ACTIVE').length,
        members: membersCount,
        teams: teamsCount,
        pendingIdeas: ideasCount,
        openTasks: openTasks.length,
        overdueTasks: overdueTasks.length,
        approachingDeadlines: upcomingTasks.length,
        blockedTasks: blockedTasks.length,
      },
      maturity,
      projects: projectSummaries,
      recentActivity,
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/alerts', async (req, res, next) => {
  try {
    const orgId = req.user.organizationId
    const now = new Date()
    const in72Hours = new Date(now.getTime() + 72 * 60 * 60 * 1000)

    const [overdueTasks, approachingTasks, blockedTasks, blockedStages, approachingProjects] =
      await Promise.all([
        prisma.task.findMany({
          where: {
            project: { organizationId: orgId },
            status: { not: 'DONE' },
            dueDate: { lt: now },
          },
          include: {
            project: { select: { id: true, name: true, key: true } },
            assignee: { select: { id: true, name: true } },
          },
          orderBy: { dueDate: 'asc' },
        }),
        prisma.task.findMany({
          where: {
            project: { organizationId: orgId },
            status: { not: 'DONE' },
            dueDate: { gte: now, lte: in72Hours },
          },
          include: {
            project: { select: { id: true, name: true, key: true } },
            assignee: { select: { id: true, name: true } },
          },
          orderBy: { dueDate: 'asc' },
        }),
        prisma.task.findMany({
          where: {
            project: { organizationId: orgId },
            status: 'BLOCKED',
          },
          include: {
            project: { select: { id: true, name: true, key: true } },
            assignee: { select: { id: true, name: true } },
          },
        }),
        prisma.projectStage.findMany({
          where: {
            project: { organizationId: orgId },
            status: 'BLOCKED',
          },
          include: {
            project: { select: { id: true, name: true, key: true } },
          },
        }),
        prisma.project.findMany({
          where: {
            organizationId: orgId,
            status: 'ACTIVE',
            deadline: { lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) },
          },
          select: { id: true, name: true, key: true, deadline: true },
          orderBy: { deadline: 'asc' },
        }),
      ])

    return res.json({
      alerts: {
        overdueTasks,
        approachingTasks,
        blockedTasks,
        blockedStages,
        approachingProjects,
      },
      totalCount:
        overdueTasks.length +
        approachingTasks.length +
        blockedTasks.length +
        blockedStages.length +
        approachingProjects.length,
    })
  } catch (err) {
    return next(err)
  }
})

module.exports = router
