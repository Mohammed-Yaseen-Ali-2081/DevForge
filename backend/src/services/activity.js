const prisma = require('../config/prisma')

async function logActivity({
  action,
  entityType,
  entityId = null,
  summary,
  organizationId,
  projectId = null,
  actorId = null,
  io = null,
}) {
  const entry = await prisma.activityLog.create({
    data: {
      action,
      entityType,
      entityId,
      summary,
      organizationId,
      projectId,
      actorId,
    },
    include: {
      actor: { select: { id: true, name: true, role: true } },
      project: { select: { id: true, name: true, key: true } },
    },
  })

  if (io) {
    io.to(`org:${organizationId}`).emit('activity:new', entry)
    if (projectId) {
      io.to(`project:${projectId}`).emit('activity:new', entry)
    }
  }

  return entry
}

module.exports = { logActivity }
