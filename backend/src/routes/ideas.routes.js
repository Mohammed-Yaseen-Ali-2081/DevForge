const express = require('express')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate, authorize } = require('../middleware/auth')
const { PROJECT_ADMIN_ROLES } = require('../utils/rbac')
const { logActivity } = require('../services/activity')
const { instantiateProjectWithTemplate } = require('./projects.routes')

const router = express.Router()
router.use(authenticate)

const createIdeaSchema = z.object({
  title: z.string().trim().min(3).max(140),
  problemStatement: z.string().trim().min(10).max(2000),
  proposedSolution: z.string().trim().min(10).max(2000),
})

const reviewIdeaSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED']),
  reviewNote: z.string().trim().max(1000).optional(),
})

const convertIdeaSchema = z.object({
  workflowTemplateId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  deadline: z.string().optional().nullable(),
})

router.get('/', async (req, res, next) => {
  try {
    const ideas = await prisma.idea.findMany({
      where: { organizationId: req.user.organizationId },
      include: {
        author: { select: { id: true, name: true, role: true } },
        reviewedBy: { select: { id: true, name: true, role: true } },
        convertedProject: { select: { id: true, name: true, key: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return res.json({ ideas })
  } catch (err) {
    return next(err)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const data = createIdeaSchema.parse(req.body)
    const idea = await prisma.idea.create({
      data: {
        title: data.title,
        problemStatement: data.problemStatement,
        proposedSolution: data.proposedSolution,
        status: 'SUBMITTED',
        organizationId: req.user.organizationId,
        authorId: req.user.id,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    })

    const io = req.app.get('io')
    if (io) io.to(`org:${req.user.organizationId}`).emit('idea:updated', idea)

    await logActivity({
      action: 'IDEA_SUBMITTED',
      entityType: 'IDEA',
      entityId: idea.id,
      summary: `${req.user.name} submitted idea "${idea.title}"`,
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      io,
    })

    return res.status(201).json({ idea })
  } catch (err) {
    return next(err)
  }
})

router.patch('/:id/review', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.idea.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    if (!existing) return res.status(404).json({ error: 'Idea not found' })
    if (existing.status === 'CONVERTED') {
      return res.status(400).json({ error: 'Converted ideas cannot be re-reviewed' })
    }

    const data = reviewIdeaSchema.parse(req.body)
    const idea = await prisma.idea.update({
      where: { id: existing.id },
      data: {
        status: data.status,
        reviewNote: data.reviewNote || null,
        reviewedById: req.user.id,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
        reviewedBy: { select: { id: true, name: true, role: true } },
        convertedProject: { select: { id: true, name: true, key: true } },
      },
    })

    const io = req.app.get('io')
    if (io) io.to(`org:${req.user.organizationId}`).emit('idea:updated', idea)

    await logActivity({
      action: 'IDEA_REVIEWED',
      entityType: 'IDEA',
      entityId: idea.id,
      summary: `${req.user.name} marked idea "${idea.title}" as ${idea.status}`,
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      io,
    })

    return res.json({ idea })
  } catch (err) {
    return next(err)
  }
})

router.post('/:id/convert', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.idea.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    if (!existing) return res.status(404).json({ error: 'Idea not found' })
    if (existing.status !== 'APPROVED') {
      return res.status(400).json({ error: 'Only approved ideas can be converted into a project' })
    }

    const data = convertIdeaSchema.parse(req.body || {})

    const result = await prisma.$transaction(async (tx) => {
      const project = await instantiateProjectWithTemplate(
        tx,
        {
          name: existing.title,
          description: `${existing.problemStatement}\n\nProposed Solution: ${existing.proposedSolution}`,
          workflowTemplateId: data.workflowTemplateId || null,
          teamId: data.teamId || null,
          deadline: data.deadline || null,
        },
        req.user.organizationId,
        req.user.id,
      )

      // Seed initial Requirements document from the approved idea
      await tx.document.create({
        data: {
          title: `${existing.title} — Initial Problem & Solution`,
          type: 'REQUIREMENT',
          content: `Problem Statement:\n${existing.problemStatement}\n\nProposed Solution:\n${existing.proposedSolution}`,
          organizationId: req.user.organizationId,
          projectId: project.id,
          authorId: existing.authorId,
        },
      })

      const idea = await tx.idea.update({
        where: { id: existing.id },
        data: {
          status: 'CONVERTED',
          convertedProjectId: project.id,
          reviewedById: existing.reviewedById || req.user.id,
        },
        include: {
          author: { select: { id: true, name: true, role: true } },
          reviewedBy: { select: { id: true, name: true, role: true } },
          convertedProject: { select: { id: true, name: true, key: true } },
        },
      })

      return { idea, project }
    })

    await logActivity({
      action: 'IDEA_CONVERTED',
      entityType: 'PROJECT',
      entityId: result.project.id,
      summary: `${req.user.name} converted idea "${existing.title}" into project ${result.project.key}`,
      organizationId: req.user.organizationId,
      projectId: result.project.id,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json(result)
  } catch (err) {
    return next(err)
  }
})

module.exports = router
