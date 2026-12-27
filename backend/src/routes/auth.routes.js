const express = require('express')
const bcrypt = require('bcryptjs')
const { z } = require('zod')
const prisma = require('../config/prisma')
const { authenticate, signToken } = require('../middleware/auth')
const { ROLES, slugify } = require('../utils/rbac')
const { logActivity } = require('../services/activity')

const router = express.Router()

const registerSchema = z.object({
  organizationName: z.string().trim().min(2).max(100),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
})

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
})

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body)

    const existing = await prisma.user.findUnique({ where: { email: data.email } })
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' })
    }

    const baseSlug = slugify(data.organizationName) || 'workspace'
    let slug = baseSlug
    let suffix = 1
    while (await prisma.organization.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix++}`
    }

    const passwordHash = await bcrypt.hash(data.password, 10)

    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: data.organizationName,
          slug,
          description: `${data.organizationName} engineering workspace on DevForge`,
        },
      })

      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
          role: ROLES.ORG_OWNER,
          title: 'Organization Owner',
          organizationId: organization.id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          title: true,
          organizationId: true,
          organization: { select: { id: true, name: true, slug: true } },
        },
      })

      await tx.team.create({
        data: {
          name: 'Core Engineering',
          description: 'Default engineering team',
          organizationId: organization.id,
          leadId: user.id,
          members: { create: { userId: user.id } },
        },
      })

      return { organization, user }
    })

    await logActivity({
      action: 'ORG_CREATED',
      entityType: 'ORGANIZATION',
      entityId: result.organization.id,
      summary: `${result.user.name} created workspace ${result.organization.name}`,
      organizationId: result.organization.id,
      actorId: result.user.id,
    })

    const token = signToken(result.user)
    return res.status(201).json({ token, user: result.user })
  } catch (err) {
    return next(err)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body)

    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    })

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const token = signToken(user)
    const { passwordHash: _, ...safeUser } = user
    return res.json({ token, user: safeUser })
  } catch (err) {
    return next(err)
  }
})

router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: req.user })
})

module.exports = router
