const { ZodError } = require('zod')

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` })
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    })
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      error: 'A record with those unique details already exists',
      target: err.meta?.target,
    })
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Requested record was not found' })
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message })
  }

  const status = err.statusCode || err.status || 500
  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[DevForge API Error]', err)
  }

  return res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
  })
}

module.exports = { notFound, errorHandler }
