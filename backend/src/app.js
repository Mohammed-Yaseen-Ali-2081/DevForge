const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const morgan = require('morgan')
const config = require('./config/env')
const { notFound, errorHandler } = require('./middleware/errorHandler')

const authRoutes = require('./routes/auth.routes')
const organizationRoutes = require('./routes/organization.routes')
const workflowRoutes = require('./routes/workflows.routes')
const projectRoutes = require('./routes/projects.routes')
const taskRoutes = require('./routes/tasks.routes')
const ideaRoutes = require('./routes/ideas.routes')
const dashboardRoutes = require('./routes/dashboard.routes')
const assistantRoutes = require('./routes/assistant.routes')

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: config.clientOrigin === '*' ? true : [config.clientOrigin, 'http://127.0.0.1:5173', 'http://localhost:5173'],
    credentials: true,
  }),
)
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))

if (config.nodeEnv !== 'test') {
  app.use(morgan('dev'))
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'devforge-backend',
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/org', organizationRoutes)
app.use('/api/workflows', workflowRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/ideas', ideaRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/assistant', assistantRoutes)

app.use(notFound)
app.use(errorHandler)

module.exports = app
