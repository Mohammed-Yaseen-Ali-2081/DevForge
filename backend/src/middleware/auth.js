const jwt = require('jsonwebtoken')
const config = require('../config/env')
const prisma = require('../config/prisma')

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      return res.status(401).json({ error: 'Missing authentication token' })
    }

    let payload
    try {
      payload = jwt.verify(token, config.jwtSecret)
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        title: true,
        organizationId: true,
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    })

    if (!user) {
      return res.status(401).json({ error: 'User account not found' })
    }

    req.user = user
    return next()
  } catch (err) {
    return next(err)
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' })
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Insufficient permissions for this action',
        requiredRoles: allowedRoles,
        currentRole: req.user.role,
      })
    }
    return next()
  }
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  )
}

module.exports = { authenticate, authorize, signToken }
