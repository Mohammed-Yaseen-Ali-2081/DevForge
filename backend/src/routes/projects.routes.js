const express = require('express')
const fs = require('fs')
const path = require('path')
const multer = require('multer')
const { z } = require('zod')
const prisma = require('../config/prisma')
const config = require('../config/env')
const { authenticate, authorize } = require('../middleware/auth')
const {
  PROJECT_ADMIN_ROLES,
  LEADERSHIP_ROLES,
  CONTRIBUTOR_ROLES,
  projectKey,
} = require('../utils/rbac')
const { calculateProjectScore } = require('../services/scoring')
const { logActivity } = require('../services/activity')

const router = express.Router()
router.use(authenticate)

// Ensure upload directory exists
const uploadRoot = path.resolve(process.cwd(), config.uploadDir)
fs.mkdirSync(uploadRoot, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
    cb(null, `${Date.now()}-${safeName}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes },
})

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  key: z.string().trim().min(2).max(10).optional(),
  description: z.string().trim().max(1000).optional(),
  teamId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  workflowTemplateId: z.string().optional().nullable(),
  deadline: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
})

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED']).optional(),
  teamId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  deadline: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
})

const updateStageSchema = z.object({
  status: z.enum(['UPCOMING', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED']).optional(),
  completedItems: z.array(z.string()).optional(),
  notes: z.string().max(2000).optional().nullable(),
})

const createDocSchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z
    .enum(['REQUIREMENT', 'ARCHITECTURE', 'ADR', 'GUIDE', 'MEETING_NOTE', 'GENERAL'])
    .default('GENERAL'),
  content: z.string().trim().min(1).max(20000),
})

const createReleaseSchema = z.object({
  version: z.string().trim().min(1).max(40),
  title: z.string().trim().min(2).max(120),
  notes: z.string().trim().min(1).max(5000),
  status: z.enum(['PLANNED', 'READY', 'RELEASED']).default('PLANNED'),
  targetDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
})

const updateReleaseSchema = createReleaseSchema.partial()

const createMeetingSchema = z.object({
  title: z.string().trim().min(2).max(120),
  agenda: z.string().trim().min(2).max(2000),
  notes: z.string().max(5000).optional().nullable(),
  scheduledAt: z.string(),
  durationMin: z.coerce.number().int().min(10).max(480).default(30),
})

const createMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
})

function parseDateOrNull(value) {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

async function generateUniqueProjectKey(organizationId, preferred) {
  const base = (preferred || 'PRJ').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'PRJ'
  let candidate = base
  let suffix = 1
  while (
    await prisma.project.findFirst({
      where: { organizationId, key: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${base.slice(0, 5)}${suffix++}`
  }
  return candidate
}

async function findOrgProject(projectId, organizationId) {
  return prisma.project.findFirst({
    where: { id: projectId, organizationId },
  })
}

async function instantiateProjectWithTemplate(tx, data, organizationId, creatorId) {
  let template = null
  if (data.workflowTemplateId) {
    template = await tx.workflowTemplate.findFirst({
      where: {
        id: data.workflowTemplateId,
        OR: [{ isSystem: true }, { organizationId }],
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    })
  }
  if (!template) {
    template = await tx.workflowTemplate.findFirst({
      where: { isSystem: true, category: 'STARTUP' },
      include: { stages: { orderBy: { order: 'asc' } } },
    })
  }

  const key = await generateUniqueProjectKey(organizationId, data.key || projectKey(data.name))
  const stagesToCreate = (template?.stages || []).map((st, idx) => ({
    order: st.order,
    name: st.name,
    description: st.description,
    guidance: st.guidance,
    checklist: st.checklist,
    completedItems: [],
    status: idx === 0 ? 'IN_PROGRESS' : 'UPCOMING',
    startedAt: idx === 0 ? new Date() : null,
  }))

  return tx.project.create({
    data: {
      name: data.name,
      key,
      description: data.description || null,
      status: 'ACTIVE',
      deadline: parseDateOrNull(data.deadline),
      organizationId,
      teamId: data.teamId || null,
      managerId: data.managerId || creatorId,
      workflowTemplateId: template?.id || null,
      stages: stagesToCreate.length > 0 ? { create: stagesToCreate } : undefined,
    },
    include: {
      team: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true, email: true, role: true } },
      workflowTemplate: { select: { id: true, name: true, category: true } },
      stages: { orderBy: { order: 'asc' } },
      tasks: true,
      documents: true,
    },
  })
}

router.get('/', async (req, res, next) => {
  try {
    const { status, teamId } = req.query
    const projects = await prisma.project.findMany({
      where: {
        organizationId: req.user.organizationId,
        ...(status ? { status } : {}),
        ...(teamId ? { teamId } : {}),
      },
      include: {
        team: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true, role: true } },
        workflowTemplate: { select: { id: true, name: true, category: true } },
        stages: { orderBy: { order: 'asc' } },
        tasks: {
          select: { id: true, status: true, dueDate: true, completedAt: true },
        },
        documents: { select: { id: true, type: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const enriched = projects.map((project) => ({
      ...project,
      engineeringScore: calculateProjectScore(project),
    }))

    return res.json({ projects: enriched })
  } catch (err) {
    return next(err)
  }
})

router.post('/', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const data = createProjectSchema.parse(req.body)

    const project = await prisma.$transaction((tx) =>
      instantiateProjectWithTemplate(tx, data, req.user.organizationId, req.user.id),
    )

    await logActivity({
      action: 'PROJECT_CREATED',
      entityType: 'PROJECT',
      entityId: project.id,
      summary: `${req.user.name} created project ${project.name} (${project.key})`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({
      project: { ...project, engineeringScore: calculateProjectScore(project) },
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
      include: {
        team: {
          include: {
            lead: { select: { id: true, name: true, email: true, role: true } },
            members: {
              include: { user: { select: { id: true, name: true, email: true, role: true } } },
            },
          },
        },
        manager: { select: { id: true, name: true, email: true, role: true } },
        workflowTemplate: { select: { id: true, name: true, category: true } },
        stages: { orderBy: { order: 'asc' } },
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, email: true, role: true } },
            stage: { select: { id: true, name: true, order: true } },
          },
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
        },
        documents: {
          include: { author: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' },
        },
        releases: { orderBy: { createdAt: 'desc' } },
        meetings: {
          include: { organizer: { select: { id: true, name: true, role: true } } },
          orderBy: { scheduledAt: 'desc' },
        },
        messages: {
          include: { sender: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
          take: 100,
        },
        activities: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
      },
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    return res.json({
      project: {
        ...project,
        engineeringScore: calculateProjectScore(project),
      },
    })
  } catch (err) {
    return next(err)
  }
})

router.patch('/:id', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await findOrgProject(req.params.id, req.user.organizationId)
    if (!existing) return res.status(404).json({ error: 'Project not found' })

    const data = updateProjectSchema.parse(req.body)
    const project = await prisma.project.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(data.deadline !== undefined ? { deadline: parseDateOrNull(data.deadline) } : {}),
      },
    })

    return res.json({ project })
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const existing = await findOrgProject(req.params.id, req.user.organizationId)
    if (!existing) return res.status(404).json({ error: 'Project not found' })

    await prisma.project.delete({ where: { id: existing.id } })
    return res.json({ ok: true })
  } catch (err) {
    return next(err)
  }
})

// ForgePath stage updates
router.patch('/:id/stages/:stageId', authorize(...LEADERSHIP_ROLES), async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const stage = await prisma.projectStage.findFirst({
      where: { id: req.params.stageId, projectId: project.id },
    })
    if (!stage) return res.status(404).json({ error: 'ForgePath stage not found' })

    const data = updateStageSchema.parse(req.body)
    const nextStatus = data.status || stage.status
    const now = new Date()

    const updated = await prisma.projectStage.update({
      where: { id: stage.id },
      data: {
        status: nextStatus,
        ...(data.completedItems !== undefined ? { completedItems: data.completedItems } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        startedAt:
          nextStatus === 'IN_PROGRESS' && !stage.startedAt ? now : stage.startedAt,
        completedAt:
          nextStatus === 'COMPLETED' ? stage.completedAt || now : nextStatus === 'UPCOMING' ? null : stage.completedAt,
      },
    })

    // Auto-start the next upcoming stage when completing current one
    if (nextStatus === 'COMPLETED') {
      const nextStage = await prisma.projectStage.findFirst({
        where: { projectId: project.id, order: stage.order + 1, status: 'UPCOMING' },
      })
      if (nextStage) {
        await prisma.projectStage.update({
          where: { id: nextStage.id },
          data: { status: 'IN_PROGRESS', startedAt: now },
        })
      }
    }

    const io = req.app.get('io')
    if (io) {
      io.to(`project:${project.id}`).emit('stage:updated', updated)
    }

    await logActivity({
      action: 'STAGE_UPDATED',
      entityType: 'PROJECT_STAGE',
      entityId: updated.id,
      summary: `${req.user.name} marked ForgePath stage "${updated.name}" as ${updated.status} in ${project.name}`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io,
    })

    return res.json({ stage: updated })
  } catch (err) {
    return next(err)
  }
})

// Engineering Score endpoint
router.get('/:id/score', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
      include: { stages: true, tasks: true, documents: true },
    })
    if (!project) return res.status(404).json({ error: 'Project not found' })

    return res.json({ engineeringScore: calculateProjectScore(project) })
  } catch (err) {
    return next(err)
  }
})

// Documents & ADRs
router.get('/:id/documents', async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const documents = await prisma.document.findMany({
      where: { projectId: project.id, organizationId: req.user.organizationId },
      include: { author: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return res.json({ documents })
  } catch (err) {
    return next(err)
  }
})

router.post('/:id/documents', async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const data = createDocSchema.parse(req.body)
    const document = await prisma.document.create({
      data: {
        title: data.title,
        type: data.type,
        content: data.content,
        organizationId: req.user.organizationId,
        projectId: project.id,
        authorId: req.user.id,
      },
      include: { author: { select: { id: true, name: true, role: true } } },
    })

    await logActivity({
      action: 'DOCUMENT_CREATED',
      entityType: 'DOCUMENT',
      entityId: document.id,
      summary: `${req.user.name} added ${document.type} doc "${document.title}" to ${project.name}`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ document })
  } catch (err) {
    return next(err)
  }
})

router.post('/:id/documents/upload', upload.single('file'), async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    if (!req.file) {
      return res.status(400).json({ error: 'A file upload is required' })
    }

    let extractedContent = `Uploaded file: ${req.file.originalname} (${req.file.size} bytes)`
    if (
      req.file.mimetype.startsWith('text/') ||
      /\.(md|txt|json|csv|yaml|yml)$/i.test(req.file.originalname)
    ) {
      try {
        extractedContent = fs.readFileSync(req.file.path, 'utf8').slice(0, 15000)
      } catch {
        // Fallback to metadata content
      }
    }

    const type = ['REQUIREMENT', 'ARCHITECTURE', 'ADR', 'GUIDE', 'MEETING_NOTE', 'GENERAL'].includes(
      req.body.type,
    )
      ? req.body.type
      : 'GENERAL'

    const document = await prisma.document.create({
      data: {
        title: (req.body.title || req.file.originalname).slice(0, 150),
        type,
        content: extractedContent,
        fileName: req.file.originalname,
        filePath: req.file.filename,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        organizationId: req.user.organizationId,
        projectId: project.id,
        authorId: req.user.id,
      },
      include: { author: { select: { id: true, name: true, role: true } } },
    })

    return res.status(201).json({ document })
  } catch (err) {
    return next(err)
  }
})

// Releases
router.post('/:id/releases', authorize(...LEADERSHIP_ROLES), async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const data = createReleaseSchema.parse(req.body)
    const release = await prisma.release.create({
      data: {
        version: data.version,
        title: data.title,
        notes: data.notes,
        status: data.status,
        targetDate: parseDateOrNull(data.targetDate),
        releasedAt: data.status === 'RELEASED' ? new Date() : null,
        projectId: project.id,
      },
    })

    await logActivity({
      action: 'RELEASE_CREATED',
      entityType: 'RELEASE',
      entityId: release.id,
      summary: `${req.user.name} created release ${release.version} for ${project.name}`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ release })
  } catch (err) {
    return next(err)
  }
})

router.patch('/:id/releases/:releaseId', authorize(...LEADERSHIP_ROLES), async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const existing = await prisma.release.findFirst({
      where: { id: req.params.releaseId, projectId: project.id },
    })
    if (!existing) return res.status(404).json({ error: 'Release not found' })

    const data = updateReleaseSchema.parse(req.body)
    const release = await prisma.release.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(data.targetDate !== undefined ? { targetDate: parseDateOrNull(data.targetDate) } : {}),
        ...(data.status === 'RELEASED' && !existing.releasedAt ? { releasedAt: new Date() } : {}),
      },
    })

    return res.json({ release })
  } catch (err) {
    return next(err)
  }
})

// Sprint Meetings
router.post('/:id/meetings', authorize(...CONTRIBUTOR_ROLES), async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const data = createMeetingSchema.parse(req.body)
    const scheduledAt = parseDateOrNull(data.scheduledAt)
    if (!scheduledAt) return res.status(400).json({ error: 'Invalid meeting date/time' })

    const meeting = await prisma.meeting.create({
      data: {
        title: data.title,
        agenda: data.agenda,
        notes: data.notes || null,
        scheduledAt,
        durationMin: data.durationMin,
        projectId: project.id,
        organizerId: req.user.id,
      },
      include: { organizer: { select: { id: true, name: true, role: true } } },
    })

    await logActivity({
      action: 'MEETING_SCHEDULED',
      entityType: 'MEETING',
      entityId: meeting.id,
      summary: `${req.user.name} scheduled meeting "${meeting.title}" for ${project.name}`,
      organizationId: req.user.organizationId,
      projectId: project.id,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ meeting })
  } catch (err) {
    return next(err)
  }
})

// Real-time Project Chat Messages
router.get('/:id/messages', async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const messages = await prisma.message.findMany({
      where: { projectId: project.id },
      include: { sender: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'asc' },
      take: 200,
    })
    return res.json({ messages })
  } catch (err) {
    return next(err)
  }
})

router.post('/:id/messages', async (req, res, next) => {
  try {
    const project = await findOrgProject(req.params.id, req.user.organizationId)
    if (!project) return res.status(404).json({ error: 'Project not found' })

    const data = createMessageSchema.parse(req.body)
    const message = await prisma.message.create({
      data: {
        content: data.content,
        projectId: project.id,
        senderId: req.user.id,
      },
      include: { sender: { select: { id: true, name: true, role: true } } },
    })

    const io = req.app.get('io')
    if (io) {
      io.to(`project:${project.id}`).emit('chat:message', message)
    }

    return res.status(201).json({ message })
  } catch (err) {
    return next(err)
  }
})

module.exports = router
module.exports.instantiateProjectWithTemplate = instantiateProjectWithTemplate
