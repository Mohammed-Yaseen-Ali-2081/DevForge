const express = require('express')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate, authorize } = require('../middleware/auth')
const { PROJECT_ADMIN_ROLES } = require('../utils/rbac')
const { logActivity } = require('../services/activity')

const router = express.Router()
router.use(authenticate)

const stageInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(400),
  guidance: z.string().trim().min(2).max(600),
  checklist: z.array(z.string().trim().min(1)).default([]),
  requiresGate: z.boolean().default(false),
})

const createTemplateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(['STUDENT', 'STARTUP', 'ENTERPRISE', 'CUSTOM']).default('CUSTOM'),
  description: z.string().trim().max(500).optional(),
  stages: z.array(stageInputSchema).min(2).max(20),
})

router.get('/', async (req, res, next) => {
  try {
    const templates = await prisma.workflowTemplate.findMany({
      where: {
        OR: [{ isSystem: true }, { organizationId: req.user.organizationId }],
      },
      include: {
        stages: { orderBy: { order: 'asc' } },
        _count: { select: { projects: true } },
      },
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
    })
    return res.json({ templates })
  } catch (err) {
    return next(err)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    const template = await prisma.workflowTemplate.findFirst({
      where: {
        id: req.params.id,
        OR: [{ isSystem: true }, { organizationId: req.user.organizationId }],
      },
      include: {
        stages: { orderBy: { order: 'asc' } },
        _count: { select: { projects: true } },
      },
    })
    if (!template) {
      return res.status(404).json({ error: 'Workflow template not found' })
    }
    return res.json({ template })
  } catch (err) {
    return next(err)
  }
})

// Only ORG_OWNER, MANAGER, and PROJECT_MANAGER may customize workflows
router.post('/', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const data = createTemplateSchema.parse(req.body)

    const template = await prisma.workflowTemplate.create({
      data: {
        name: data.name,
        category: data.category,
        description: data.description,
        isSystem: false,
        organizationId: req.user.organizationId,
        stages: {
          create: data.stages.map((stage, index) => ({
            order: index + 1,
            name: stage.name,
            description: stage.description,
            guidance: stage.guidance,
            checklist: stage.checklist,
            requiresGate: stage.requiresGate,
          })),
        },
      },
      include: {
        stages: { orderBy: { order: 'asc' } },
        _count: { select: { projects: true } },
      },
    })

    await logActivity({
      action: 'WORKFLOW_CREATED',
      entityType: 'WORKFLOW_TEMPLATE',
      entityId: template.id,
      summary: `${req.user.name} created ForgePath template "${template.name}" (${template.stages.length} stages)`,
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ template })
  } catch (err) {
    return next(err)
  }
})

router.put('/:id', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.workflowTemplate.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user.organizationId,
        isSystem: false,
      },
    })
    if (!existing) {
      return res.status(404).json({ error: 'Editable custom workflow template not found' })
    }

    const data = createTemplateSchema.parse(req.body)

    const template = await prisma.$transaction(async (tx) => {
      await tx.workflowStageTemplate.deleteMany({ where: { templateId: existing.id } })
      return tx.workflowTemplate.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          category: data.category,
          description: data.description,
          stages: {
            create: data.stages.map((stage, index) => ({
              order: index + 1,
              name: stage.name,
              description: stage.description,
              guidance: stage.guidance,
              checklist: stage.checklist,
              requiresGate: stage.requiresGate,
            })),
          },
        },
        include: {
          stages: { orderBy: { order: 'asc' } },
          _count: { select: { projects: true } },
        },
      })
    })

    return res.json({ template })
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.workflowTemplate.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user.organizationId,
        isSystem: false,
      },
    })
    if (!existing) {
      return res.status(404).json({ error: 'Deletable custom workflow template not found' })
    }

    await prisma.workflowTemplate.delete({ where: { id: existing.id } })
    return res.json({ ok: true })
  } catch (err) {
    return next(err)
  }
})

module.exports = router
