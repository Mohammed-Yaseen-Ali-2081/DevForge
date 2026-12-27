const express = require('express')
const bcrypt = require('bcryptjs')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate, authorize } = require('../middleware/auth')
const { ALL_ROLES, MANAGEMENT_ROLES, PROJECT_ADMIN_ROLES } = require('../utils/rbac')
const { logActivity } = require('../services/activity')

const router = express.Router()
router.use(authenticate)

const createMemberSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128).default('DevForge123!'),
  role: z.enum(ALL_ROLES).default('DEVELOPER'),
  title: z.string().trim().max(100).optional(),
})

const updateMemberSchema = z.object({
  role: z.enum(ALL_ROLES).optional(),
  title: z.string().trim().max(100).optional(),
  name: z.string().trim().min(2).max(100).optional(),
})

const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  leadId: z.string().optional().nullable(),
  memberIds: z.array(z.string()).optional(),
})

const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  leadId: z.string().optional().nullable(),
})

router.get('/organization', async (req, res, next) => {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: req.user.organizationId },
      include: {
        _count: { select: { users: true, teams: true, projects: true, ideas: true } },
      },
    })
    return res.json({ organization: org })
  } catch (err) {
    return next(err)
  }
})

router.get('/members', async (req, res, next) => {
  try {
    const members = await prisma.user.findMany({
      where: { organizationId: req.user.organizationId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        title: true,
        createdAt: true,
        teamMemberships: {
          include: { team: { select: { id: true, name: true } } },
        },
        ledTeams: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    })
    return res.json({ members })
  } catch (err) {
    return next(err)
  }
})

router.post('/members', authorize(...MANAGEMENT_ROLES), async (req, res, next) => {
  try {
    const data = createMemberSchema.parse(req.body)
    const passwordHash = await bcrypt.hash(data.password, 10)

    const member = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
        title: data.title || data.role.replace(/_/g, ' '),
        organizationId: req.user.organizationId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        title: true,
        createdAt: true,
      },
    })

    await logActivity({
      action: 'MEMBER_ADDED',
      entityType: 'USER',
      entityId: member.id,
      summary: `${req.user.name} added ${member.name} as ${member.role}`,
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ member })
  } catch (err) {
    return next(err)
  }
})

router.patch('/members/:id', authorize(...MANAGEMENT_ROLES), async (req, res, next) => {
  try {
    const data = updateMemberSchema.parse(req.body)
    const existing = await prisma.user.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    if (!existing) {
      return res.status(404).json({ error: 'Member not found' })
    }

    const member = await prisma.user.update({
      where: { id: existing.id },
      data,
      select: { id: true, name: true, email: true, role: true, title: true },
    })

    return res.json({ member })
  } catch (err) {
    return next(err)
  }
})

router.get('/teams', async (req, res, next) => {
  try {
    const teams = await prisma.team.findMany({
      where: { organizationId: req.user.organizationId },
      include: {
        lead: { select: { id: true, name: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: 'asc' },
    })
    return res.json({ teams })
  } catch (err) {
    return next(err)
  }
})

router.post('/teams', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const data = createTeamSchema.parse(req.body)
    const uniqueMemberIds = Array.from(
      new Set([...(data.memberIds || []), ...(data.leadId ? [data.leadId] : [])]),
    )

    if (uniqueMemberIds.length > 0) {
      const validUsers = await prisma.user.findMany({
        where: { id: { in: uniqueMemberIds }, organizationId: req.user.organizationId },
        select: { id: true },
      })
      if (validUsers.length !== uniqueMemberIds.length) {
        return res.status(400).json({ error: 'One or more selected users do not belong to your organization' })
      }
    }

    const team = await prisma.team.create({
      data: {
        name: data.name,
        description: data.description,
        organizationId: req.user.organizationId,
        leadId: data.leadId || null,
        members: {
          create: uniqueMemberIds.map((userId) => ({ userId })),
        },
      },
      include: {
        lead: { select: { id: true, name: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
        _count: { select: { projects: true } },
      },
    })

    await logActivity({
      action: 'TEAM_CREATED',
      entityType: 'TEAM',
      entityId: team.id,
      summary: `${req.user.name} created team ${team.name}`,
      organizationId: req.user.organizationId,
      actorId: req.user.id,
      io: req.app.get('io'),
    })

    return res.status(201).json({ team })
  } catch (err) {
    return next(err)
  }
})

router.patch('/teams/:id', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const data = updateTeamSchema.parse(req.body)
    const existing = await prisma.team.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    if (!existing) {
      return res.status(404).json({ error: 'Team not found' })
    }

    const team = await prisma.team.update({
      where: { id: existing.id },
      data,
      include: {
        lead: { select: { id: true, name: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
        _count: { select: { projects: true } },
      },
    })

    if (data.leadId) {
      await prisma.teamMember.upsert({
        where: { teamId_userId: { teamId: team.id, userId: data.leadId } },
        update: {},
        create: { teamId: team.id, userId: data.leadId },
      })
    }

    return res.json({ team })
  } catch (err) {
    return next(err)
  }
})

router.post('/teams/:id/members', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const { userId } = z.object({ userId: z.string() }).parse(req.body)
    const team = await prisma.team.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    const user = await prisma.user.findFirst({
      where: { id: userId, organizationId: req.user.organizationId },
    })
    if (!team || !user) {
      return res.status(404).json({ error: 'Team or user not found in organization' })
    }

    await prisma.teamMember.upsert({
      where: { teamId_userId: { teamId: team.id, userId: user.id } },
      update: {},
      create: { teamId: team.id, userId: user.id },
    })

    const updated = await prisma.team.findUnique({
      where: { id: team.id },
      include: {
        lead: { select: { id: true, name: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
        _count: { select: { projects: true } },
      },
    })

    return res.status(201).json({ team: updated })
  } catch (err) {
    return next(err)
  }
})

router.delete('/teams/:id/members/:userId', authorize(...PROJECT_ADMIN_ROLES), async (req, res, next) => {
  try {
    const team = await prisma.team.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    })
    if (!team) {
      return res.status(404).json({ error: 'Team not found' })
    }

    await prisma.teamMember.deleteMany({
      where: { teamId: team.id, userId: req.params.userId },
    })

    return res.json({ ok: true })
  } catch (err) {
    return next(err)
  }
})

module.exports = router
