const express = require('express')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate, authorize } = require('../middleware/auth')
const { LEADERSHIP_ROLES, CONTRIBUTOR_ROLES } = require('../utils/rbac')
const { logActivity } = require('../services/activity')

const router = express.Router()
router.use(authenticate)

const createTaskSchema = z.object({
  projectId: z.string(),
  stageId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'DONE']).default('TODO'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  blockerNote: z.string().max(1000).optional().nullable(),
})

const updateTaskSchema = createTaskSchema.omit({ projectId: true }).partial()

function parseDateOrNull(val) {
  if (!val) return null
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? null : d
}

router.get('/', async (req, res, next) => {
  try {
    const { projectId, status, assigneeId, overdue } = req.query
    const where = {
      project: { organizationId: req.user.organizationId },
      ...(projectId ? { projectId } : {}),
      ...(status ? { status } : {}),
      ...(assigneeId ? { assigneeId } : {}),
    }

    if (overdue === 'true') {
      where.dueDate = { lt: new Date() }
      where.status = { not: 'DONE' }
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        project: { select: { id: true, name: true, key: true } },
        stage: { select: { id: true, name: true, order: true } },
        assignee: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    })

    return res.json({ tasks })
  } catch (err) {
    return next(err)
  }
})

router.post('/', authorize(...CONTRIBUTOR_ROLES), async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body)
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, organizationId: req.user.organizationId },
    })
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description || null,
        status: data.status,
        priority: data.priority,
        dueDate: parseDateOrNull(data.dueDate),
        blockerNote: data.blockerNote || null,
        projectId: project.id,
        stageId: data.stageId || null,
        assigneeId: data.assigneeId || null,
        createdById: req.user.id,
        completedAt: data.status === 'DONE' ? new Date() : null,
      },
      include: {
        project: { select: { id: true, name: true, key: true } },
        stage: { select: { id: true, name: true, order: true } },
        assignee: { select: { id: true, name: true, email: true, role: true } },
      },
    })

    const io = req.app.get('io')
    if (io) io.to(`project:${project.id}`).emit('task:updated', task)

    await logActivity({
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: task.id,
      summary: `${req.user.name} created task "${task.title}" in ${project.name}`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io,
    })

    return res.status(201).json({ task })
  } catch (err) {
    return next(err)
  }
})

router.patch('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        project: { organizationId: req.user.organizationId },
      },
      include: { project: true },
    })
    if (!existing) return res.status(404).json({ error: 'Task not found' })

    // Students/interns may only update tasks assigned to them
    const isRestricted = ['STUDENT', 'INTERN'].includes(req.user.role)
    if (isRestricted && existing.assigneeId !== req.user.id) {
      return res.status(403).json({
        error: 'You can only update tasks assigned to you',
      })
    }

    const data = updateTaskSchema.parse(req.body)
    const nextStatus = data.status || existing.status
    const task = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(data.dueDate !== undefined ? { dueDate: parseDateOrNull(data.dueDate) } : {}),
        completedAt:
          nextStatus === 'DONE'
            ? existing.completedAt || new Date()
            : data.status
              ? null
              : existing.completedAt,
      },
      include: {
        project: { select: { id: true, name: true, key: true } },
        stage: { select: { id: true, name: true, order: true } },
        assignee: { select: { id: true, name: true, email: true, role: true } },
      },
    })

    const io = req.app.get('io')
    if (io) io.to(`project:${existing.projectId}`).emit('task:updated', task)

    if (data.status && data.status !== existing.status) {
      await logActivity({
        action: 'TASK_STATUS_CHANGED',
        entityType: 'TASK',
        entityId: task.id,
        summary: `${req.user.name} moved "${task.title}" to ${task.status}`,
        organizationId: req.user.organizationId,
        projectId: existing.projectId,
        actorId: req.user.id,
        io,
      })
    }

    return res.json({ task })
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', authorize(...LEADERSHIP_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        project: { organizationId: req.user.organizationId },
      },
    })
    if (!existing) return res.status(404).json({ error: 'Task not found' })

    await prisma.task.delete({ where: { id: existing.id } })
    return res.json({ ok: true })
  } catch (err) {
    return next(err)
  }
})

module.exports = router
