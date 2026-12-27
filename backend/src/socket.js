const { Server } = require('socket.io')
const jwt = require('jsonwebtoken')
const config = require('./config/env')
const prisma = require('./config/prisma')

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.clientOrigin === '*' ? true : [config.clientOrigin, 'http://127.0.0.1:5173'],
      credentials: true,
    },
  })

  io.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '')

      if (!rawToken) {
        return next(new Error('Authentication required'))
      }

      const payload = jwt.verify(rawToken, config.jwtSecret)
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, email: true, role: true, organizationId: true },
      })

      if (!user) {
        return next(new Error('User not found'))
      }

      socket.user = user
      return next()
    } catch {
      return next(new Error('Invalid authentication token'))
    }
  })

  io.on('connection', (socket) => {
    const { organizationId } = socket.user
    socket.join(`org:${organizationId}`)

    socket.on('project:join', async (projectId, callback) => {
      try {
        const project = await prisma.project.findFirst({
          where: { id: projectId, organizationId },
          select: { id: true },
        })
        if (!project) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Project not found' })
          return
        }
        socket.join(`project:${projectId}`)
        if (typeof callback === 'function') callback({ ok: true, room: `project:${projectId}` })
      } catch {
        if (typeof callback === 'function') callback({ ok: false, error: 'Failed to join room' })
      }
    })

    socket.on('project:leave', (projectId) => {
      socket.leave(`project:${projectId}`)
    })
  })

  return io
}

module.exports = { initSocket }
